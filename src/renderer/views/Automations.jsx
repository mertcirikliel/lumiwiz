import { AutomationIcon } from '../components/AutomationIcon.jsx';
import { Button, Toggle } from '../components/basics.jsx';
import { Icon } from '../components/Icon.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { useNavigation } from '../navigation.js';
import { describeActions, describeTrigger, findTrouble } from '../times.js';
import { useHome } from '../useHome.js';
import { AutomationEditor } from './AutomationEditor.jsx';

/** The id is of the automation to edit, "new" for a new one, or null for the list. */
export function Automations({ id }) {
  const { automations } = useHome();
  const automation = automations.find((item) => item.id === id);
  // The key starts a fresh editor for another automation, such as a copy.
  return automation || id === 'new' ? <AutomationEditor key={id} automation={automation} /> : <AutomationList />;
}

function AutomationList() {
  const { automations, rooms, scenes, call } = useHome();
  const { go } = useNavigation();
  return (
    <>
      <PageHeader title="Automations">
        <span className="spacer" />
        <Button icon="plus" variant="primary" onClick={() => go('automations', 'new')}>
          New automation
        </Button>
      </PageHeader>
      <section className="panel light-list">
        {automations.map((automation) => {
          const { id, name, icon, enabled, actions } = automation;
          const trouble = findTrouble(automation);
          return (
            <div key={id} className="light-row automation-row">
              <button type="button" className="light-name" onClick={() => go('automations', id)}>
                <AutomationIcon name={icon} />
                <span>
                  <strong>{name}</strong>
                  <small>{describeTrigger(automation)}</small>
                </span>
              </button>
              <span className={trouble ? 'effect bad' : 'effect'}>{trouble ?? describeActions(actions, rooms, scenes)}</span>
              <Button disabled={actions.length === 0} onClick={() => call('runAutomation', id)}>
                Run now
              </Button>
              <button type="button" className="square" aria-label={`Edit ${name}`} title="Edit" onClick={() => go('automations', id)}>
                <Icon name="pencil" size={18} />
              </button>
              <Toggle checked={enabled} label={name} onChange={(on) => call('saveAutomation', { ...automation, enabled: on })} />
            </div>
          );
        })}
        {automations.length === 0 && <p className="hint">No automations yet. Make one to have your lights change by themselves.</p>}
      </section>
    </>
  );
}
