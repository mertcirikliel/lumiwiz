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
  #socket = null;
  #opening = null;
  #pending = new Map();
  #queues = new Map();
  #onDiscovered = new Set();

  constructor({ port = WIZ_PORT, retryDelays = RETRY_DELAYS, getBroadcastAddresses } = {}) {
    this.port = port;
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
    const socket = await this.#open();
    const found = new Map();
    const listener = (ip, mac) => found.set(mac, { ip, mac });
    this.#onDiscovered.add(listener);
    const broadcast = () => {
      for (const address of this.getBroadcastAddresses()) {
        // One unreachable network, such as a VPN, must not stop the others.
        socket.send(DISCOVERY_MESSAGE, this.port, address, () => {});
      }
    };
    broadcast();
    const repeat = setInterval(broadcast, 800);
    try {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    } finally {
      clearInterval(repeat);
      this.#onDiscovered.delete(listener);
    }
    return [...found.values()];
  }

  close() {
    for (const pending of [...this.#pending.values()]) pending.fail(new WizError('Client closed', 'CLOSED'));
    this.#socket?.close();
    this.#socket = null;
    this.#opening = null;
  }

  async #send(ip, method, params) {
    const socket = await this.#open();
    const message = JSON.stringify({ method, params });
    return new Promise((resolve, reject) => {
      let timer;
      let attempt = 0;
      let sendError = null;
      const finish = (settle) => (value) => {
        clearTimeout(timer);
        this.#pending.delete(ip);
        settle(value);
      };
      const succeed = finish(resolve);
      const fail = finish(reject);
      this.#pending.set(ip, { method, succeed, fail });

      const sendAttempt = () => {
        if (attempt === this.retryDelays.length) {
          fail(new WizError(sendError?.message ?? `No reply from ${ip}`, sendError?.code ?? 'TIMEOUT'));
          return;
        }
        socket.send(message, this.port, ip, (error) => {
          sendError = error;
        });
        timer = setTimeout(sendAttempt, this.retryDelays[attempt]);
        attempt += 1;
      };
      sendAttempt();
    });
  }

  #receive(data, ip) {
    let reply;
    try {
      reply = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (reply === null || typeof reply !== 'object') return;

    if (reply.method === 'registration' && typeof reply.result?.mac === 'string') {
      for (const listener of this.#onDiscovered) listener(ip, reply.result.mac);
      return;
    }
    const pending = this.#pending.get(ip);
    if (!pending || pending.method !== reply.method) return;
    if (reply.error) pending.fail(new WizError(reply.error.message ?? 'The light refused the command', reply.error.code));
    else pending.succeed(reply.result ?? {});
  }

  /** Opens the shared socket on first use, and again if the network made it fail. */
  #open() {
    this.#opening ??= new Promise((resolve, reject) => {
      const socket = dgram.createSocket('udp4');
      socket.on('message', (data, remote) => this.#receive(data, remote.address));
      socket.on('error', (error) => {
        if (this.#socket === socket || this.#socket === null) {
          this.#socket = null;
          this.#opening = null;
        }
        socket.close();
        reject(error);
      });
      socket.bind(0, () => {
        socket.setBroadcast(true);
        this.#socket = socket;
        resolve(socket);
      });
    });
    return this.#opening;
  }
}
