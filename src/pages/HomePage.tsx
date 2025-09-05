import { Title } from '@mantine/core';
import { getReferenceString } from '@medplum/core';
import { Practitioner, Patient, Task } from '@medplum/fhirtypes';
import { Document, ResourceName, SearchControl, useMedplum, useMedplumNavigate, useMedplumProfile } from '@medplum/react';
import { JSX } from 'react';
import { Outlet } from 'react-router';

/**
 * Home page that greets the user and displays a list of patients.
 * When a clinician clicks a patient row, we create a Task for that patient (on demand),
 * then navigate to the patient page.
 */
export function HomePage(): JSX.Element {
  const profile = useMedplumProfile() as Practitioner;
  const medplum = useMedplum();
  const navigate = useMedplumNavigate();

  const handlePatientClick = async (e: any) => {
    // e.resource should be the clicked row's resource summary
    const ref = getReferenceString(e.resource); // "Patient/<id>"
    const patientId = e.resource?.id as string | undefined;

    // Kick off Task create (best-effort) — do not block navigation
    if (patientId) {
      try {
        // Read full patient so we can include the NHS number in the Task payload
        const patient = (await medplum.readResource<'Patient'>('Patient', patientId)) as Patient;
        const nhs =
          patient.identifier?.find((i) => i.system === 'https://fhir.nhs.uk/Id/nhs-number')?.value;

        const task: Task = {
          resourceType: 'Task',
          status: 'requested',            // matches your Subscription filter
          intent: 'order',
          for: { reference: ref },
          authoredOn: new Date().toISOString(),
          description: 'Trigger GP Connect lookup',
          input: nhs
            ? [
                {
                  type: {
                    coding: [
                      {
                        system: 'http://terminology.hl7.org/CodeSystem/task-input-type',
                        code: 'patient-identifier',
                        display: 'Patient identifier',
                      },
                    ],
                    text: 'NHS number',
                  },
                  valueIdentifier: {
                    system: 'https://fhir.nhs.uk/Id/nhs-number',
                    value: nhs,
                  },
                },
              ]
            : undefined,
        };

        // Fire-and-forget; if it fails we still navigate
        medplum.createResource(task).catch((err) => {
          console.error('[HomePage] Task create failed', err);
        });
      } catch (err) {
        console.error('[HomePage] Failed to prepare Task', err);
      }
    }

    // Navigate immediately to the patient page
    navigate(`/${ref}`);
  };

  return (
    <Document>
      <Title>
        <ResourceName value={profile} link />
      </Title>
      <SearchControl
        search={{ resourceType: 'Patient', fields: ['name', 'birthdate', 'gender'] }}
        onClick={handlePatientClick}
        hideToolbar
      />
      <Outlet />
    </Document>
  );
}
