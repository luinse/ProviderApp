import { Modal } from '@mantine/core';
import { showNotification } from '@mantine/notifications';
import { createReference, getQuestionnaireAnswers, normalizeErrorString } from '@medplum/core';
import { Questionnaire, QuestionnaireResponse, Schedule } from '@medplum/fhirtypes';
import { Loading, QuestionnaireForm, useMedplum } from '@medplum/react';
import { IconCircleCheck, IconCircleOff } from '@tabler/icons-react';
import { JSX } from 'react';

// ✅ Import your local bot logic
import { handler as blockAvailabilityHandler } from '../../bots/blockAvailability';

export interface BlockAvailabilityProps {
  readonly schedule: Schedule;
  readonly opened: boolean;
  readonly handlers: {
    readonly open: () => void;
    readonly close: () => void;
    readonly toggle: () => void;
  };
  readonly onBlocked?: () => void;
}

export function BlockAvailability(props: BlockAvailabilityProps): JSX.Element {
  const { schedule, opened, handlers, onBlocked } = props;
  const medplum = useMedplum();

  if (!schedule) {
    return <Loading />;
  }

  async function handleQuestionnaireSubmit(formData: QuestionnaireResponse): Promise<void> {
    const answers = getQuestionnaireAnswers(formData);

    try {
      const input = {
        schedule: createReference(schedule),
        start: answers['start-date'].valueDateTime as string,
        end: answers['end-date'].valueDateTime as string,
      };

      await blockAvailabilityHandler(medplum, {
        input,
        bot: { reference: 'Bot/local' },
        contentType: 'application/fhir+json',
        secrets: {}, // ✅ Required to fix TS error
      });

      showNotification({
        icon: <IconCircleCheck />,
        title: 'Success',
        message: 'Availability blocked',
      });

      if (onBlocked) {
        onBlocked();
      }
    } catch (err) {
      showNotification({
        color: 'red',
        icon: <IconCircleOff />,
        title: 'Error',
        message: normalizeErrorString(err),
      });
    }

    handlers.close();
  }

  return (
    <Modal opened={opened} onClose={handlers.close} title="Block Availability">
      <QuestionnaireForm
        questionnaire={blockAvailabilityQuestionnaire}
        subject={createReference(schedule)}
        onSubmit={handleQuestionnaireSubmit}
      />
    </Modal>
  );
}

const blockAvailabilityQuestionnaire: Questionnaire = {
  resourceType: 'Questionnaire',
  status: 'active',
  title: 'Block Availability',
  id: 'block-availability',
  item: [
    {
      linkId: 'start-date',
      type: 'dateTime',
      text: 'Start Date',
      required: true,
    },
    {
      linkId: 'end-date',
      type: 'dateTime',
      text: 'End Date',
      required: true,
    },
  ],
};
