import dgram from 'node:dgram';
import os from 'node:os';
import { WIZ_PORT, broadcastAddresses } from './protocol.js';

// UDP can drop packets, so each request is resent until the bulb replies.
const RETRY_DELAYS = [400, 800, 1200];

// "register: false" makes every bulb answer with its MAC without subscribing us to updates.
const DISCOVERY_MESSAGE = JSON.stringify({
  method: 'registration',
  params: { phoneMac: 'AAAAAAAAAAAA', register: false, phoneIp: '1.2.3.4', id: '1' },
});

export class WizError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'WizError';
    this.code = code;
  }
}

export class WizClient {
  #opening = null;
  #closed = false;
  #pending = new Map();
  #queues = new Map();

  constructor({ port = WIZ_PORT, retryDelays = RETRY_DELAYS, getBroadcastAddresses, onError = () => {} } = {}) {
    this.port = port;
    this.onError = onError;
    this.retryDelays = retryDelays;
    this.getBroadcastAddresses = getBroadcastAddresses ?? (() => broadcastAddresses(os.networkInterfaces()));
  }

  /** Sends one request. Requests to the same bulb run in order, since replies only name the method. */
  request(ip, method, params = {}) {
    const previous = this.#queues.get(ip) ?? Promise.resolve();
    const run = previous.catch(() => {}).then(() => this.#send(ip, method, params));
    this.#queues.set(ip, run);
    const cleanUp = () => {
      if (this.#queues.get(ip) === run) this.#queues.delete(ip);
    };
    run.then(cleanUp, cleanUp);
    return run;
  }

  /** Returns [{ ip, mac }] for every bulb that answers within the wait time. */
  async discover(waitMs = 2500) {
    const found = new Map();
    // Each network gets its own socket, so an unreachable one, such as a VPN, can't stop the others.
    const sockets = new Map();
    let done = false;
    const onMessage = (data, ip) => {
      const reply = parseReply(data);
      const mac = reply?.method === 'registration' ? reply.result?.mac : null;
      if (typeof mac === 'string') found.set(mac, { ip, mac });
    };
    const send = async (address) => {
      try {
        if (!sockets.has(address)) sockets.set(address, this.#createSocket(onMessage, () => sockets.delete(address)));
        const socket = await sockets.get(address);
        if (!done) socket.send(DISCOVERY_MESSAGE, this.port, address, (error) => error && this.onError(error));
      } catch (error) {
        sockets.delete(address);
        this.onError(error);
      }
    };
    const broadcast = () => this.getBroadcastAddresses().forEach(send);
    broadcast();
    const repeat = setInterval(broadcast, 800);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    done = true;
    clearInterval(repeat);
    for (const opening of sockets.values()) opening.then(closeSocket, () => {});
    return [...found.values()];
  }

  close() {
    this.#closed = true;
    for (const pending of [...this.#pending.values()]) pending.fail(new WizError('Client closed', 'CLOSED'));
    this.#dropSocket();
  }

  #send(ip, method, params) {
    const message = JSON.stringify({ method, params });
    return new Promise((resolve, reject) => {
      let timer;
      let attempt = 0;
      let sendError = null;
      let settled = false;
      const finish = (settle) => (value) => {
        settled = true;
        clearTimeout(timer);
        this.#pending.delete(ip);
        settle(value);
      };
      const succeed = finish(resolve);
      const fail = finish(reject);
      this.#pending.set(ip, { method, succeed, fail });

      const sendAttempt = async () => {
        if (attempt === this.retryDelays.length) {
          fail(new WizError(sendError?.message ?? `No reply from ${ip}`, sendError?.code ?? 'TIMEOUT'));
          // Start fresh next time, in case the silence comes from the socket and not the bulb.
          if (this.#pending.size === 0) this.#dropSocket();
          return;
        }
        timer = setTimeout(sendAttempt, this.retryDelays[attempt]);
        attempt += 1;
        try {
          // The socket can fail between attempts, so each attempt asks for the current one.
          const socket = await this.#open();
          if (settled) return;
          socket.send(message, this.port, ip, (error) => {
            sendError = error;
          });
        } catch (error) {
          sendError = error;
        }
      };
      sendAttempt();
    });
  }

  #receive(data, ip) {
    const reply = parseReply(data);
    const pending = this.#pending.get(ip);
    if (!reply || !pending || pending.method !== reply.method) return;
    if (reply.error) pending.fail(new WizError(reply.error.message ?? 'The light refused the command', reply.error.code));
    else pending.succeed(reply.result ?? {});
  }

  /** Returns the socket shared by all requests. Opens it on first use, and again after it failed. */
  #open() {
    if (this.#closed) return Promise.reject(new WizError('Client closed', 'CLOSED'));
    if (!this.#opening) {
      const forget = () => {
        if (this.#opening === opening) this.#opening = null;
      };
      const opening = this.#createSocket((data, ip) => this.#receive(data, ip), forget);
      this.#opening = opening;
      opening.catch(forget);
    }
    return this.#opening;
  }

  #dropSocket() {
    this.#opening?.then(closeSocket, () => {});
    this.#opening = null;
  }

  /** Opens a UDP socket. If it fails later, it is closed and onFailed is called. */
  #createSocket(onMessage, onFailed) {
    return new Promise((resolve, reject) => {
      const socket = dgram.createSocket('udp4');
      socket.on('message', (data, remote) => onMessage(data, remote.address));
      socket.on('error', (error) => {
        this.onError(error);
        closeSocket(socket);
        reject(error);
        onFailed();
      });
      socket.bind(0, () => {
        try {
          socket.setBroadcast(true);
          resolve(socket);
        } catch (error) {
          socket.emit('error', error);
        }
      });
    });
  }
}

function parseReply(data) {
  try {
    const reply = JSON.parse(data.toString());
    return typeof reply === 'object' ? reply : null;
  } catch {
    return null;
  }
}

function closeSocket(socket) {
  try {
    socket.close();
  } catch {
    // It was already closed.
  }
}
