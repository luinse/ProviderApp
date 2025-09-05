import React, { useState, useEffect } from 'react';
import type { JSX } from 'react';
import {
  Document,
  QuestionnaireForm,
  useMedplum,
  useMedplumProfile,
} from '@medplum/react';
import { Patient, ServiceRequest, Coding, Identifier } from '@medplum/fhirtypes';

export function DiagnosticImagingRequestForm(): JSX.Element {
  const medplum = useMedplum();
  const profile = useMedplumProfile();
  const [selectedPatient, setSelectedPatient] = useState<Patient | undefined>();
  const [patientAnchor, setPatientAnchor] = useState<HTMLElement | null>(null);

  const getNhsNumber = (patient: Patient | undefined): string | undefined =>
    patient?.identifier?.find((id) => id.system === 'https://fhir.nhs.uk/Id/nhs-number')?.value;

  const handleChange = async (formData: any) => {
    const patientRef = formData.item
      ?.flatMap((group: any) => group.item || [])
      .find((i: any) => i.linkId === 'patient')?.answer?.[0]?.valueReference?.reference;

    if (patientRef) {
      const patient = await medplum.readResource('Patient', patientRef.split('/')[1]);
      setSelectedPatient(patient);
    } else {
      setSelectedPatient(undefined);
    }

    const el = document.querySelector('[name="patient"]');
    if (el instanceof HTMLElement) {
      setPatientAnchor(el.closest('div'));
    }
  };

  useEffect(() => {
    if (selectedPatient && patientAnchor) {
      const existing = document.getElementById('patient-info-display');
      if (existing) existing.remove();

      const container = document.createElement('div');
      container.id = 'patient-info-display';
      container.style.marginTop = '0.5rem';

      const nhsLabel = document.createElement('label');
      nhsLabel.textContent = 'NHS Number';
      nhsLabel.style.fontWeight = 'bold';
      const nhsInput = document.createElement('input');
      nhsInput.type = 'text';
      nhsInput.readOnly = true;
      nhsInput.value = getNhsNumber(selectedPatient) ?? 'Not available';

      const dobLabel = document.createElement('label');
      dobLabel.textContent = 'Date of Birth';
      dobLabel.style.fontWeight = 'bold';
      dobLabel.style.marginTop = '0.5rem';
      const dobInput = document.createElement('input');
      dobInput.type = 'text';
      dobInput.readOnly = true;
      dobInput.value = selectedPatient?.birthDate ?? 'Not available';

      container.appendChild(nhsLabel);
      container.appendChild(document.createElement('br'));
      container.appendChild(nhsInput);
      container.appendChild(document.createElement('br'));
      container.appendChild(dobLabel);
      container.appendChild(document.createElement('br'));
      container.appendChild(dobInput);

      patientAnchor.appendChild(container);
    }
  }, [selectedPatient, patientAnchor]);

  return (
    <Document>
      <QuestionnaireForm
        questionnaire={{
          resourceType: 'Questionnaire',
          id: 'diagnostic-imaging-request',
          title: 'Diagnostic Imaging Request',
          status: 'active',
          item: [
            {
              linkId: 'patient-information',
              text: 'Patient Information',
              type: 'group',
              item: [
                {
                  linkId: 'patient',
                  text: 'Select Patient (NHS Number / Name)',
                  type: 'reference',
                  extension: [
                    {
                      url: 'http://hl7.org/fhir/StructureDefinition/questionnaire-referenceResource',
                      valueCodeableConcept: {
                        coding: [
                          {
                            system: 'http://hl7.org/fhir/resource-types',
                            code: 'Patient',
                            display: 'Patient',
                          },
                        ],
                      },
                    },
                  ],
                },
              ],
            },
            {
              linkId: 'imaging-details',
              text: 'Imaging Details',
              type: 'group',
              item: [
                {
                  linkId: 'imaging-type',
                  text: 'What type of imaging is requested?',
                  type: 'choice',
                  answerOption: [
                    { valueCoding: { code: 'CT', display: 'Computed Tomography (CT)', system: 'http://dicom.nema.org/resources/ontology/DCM' } },
                    { valueCoding: { code: 'MR', display: 'Magnetic Resonance (MRI)', system: 'http://dicom.nema.org/resources/ontology/DCM' } },
                    { valueCoding: { code: 'US', display: 'Ultrasound (US)', system: 'http://dicom.nema.org/resources/ontology/DCM' } },
                    { valueCoding: { code: 'CR', display: 'Computed Radiography (CR)', system: 'http://dicom.nema.org/resources/ontology/DCM' } },
                    { valueCoding: { code: 'DX', display: 'Digital Radiography (DX)', system: 'http://dicom.nema.org/resources/ontology/DCM' } },
                  ],
                },
                {
                  linkId: 'imaging-body-part',
                  text: 'What body part is to be imaged?',
                  type: 'string',
                },
                {
                  linkId: 'imaging-laterality',
                  text: 'Is laterality relevant?',
                  type: 'choice',
                  answerOption: [
                    { valueCoding: { code: '419161000', display: 'Left', system: 'http://snomed.info/sct' } },
                    { valueCoding: { code: '419465000', display: 'Right', system: 'http://snomed.info/sct' } },
                    { valueCoding: { code: '51440002', display: 'Bilateral', system: 'http://snomed.info/sct' } },
                  ],
                },
              ],
            },
            {
              linkId: 'clinical-information',
              text: 'Clinical Information',
              type: 'group',
              item: [
                {
                  linkId: 'clinical-reason',
                  text: 'What is the clinical reason for the request?',
                  type: 'string',
                },
                {
                  linkId: 'clinical-history',
                  text: 'Describe the patient’s relevant symptoms or clinical history.',
                  type: 'text',
                },
                {
                  linkId: 'request-priority',
                  text: 'What is the priority of the request?',
                  type: 'choice',
                  answerOption: [
                    { valueCoding: { code: '394848005', display: 'Routine', system: 'http://snomed.info/sct' } },
                    { valueCoding: { code: '50851000119106', display: 'Urgent', system: 'http://snomed.info/sct' } },
                  ],
                },
              ],
            },
          ],
        }}
        onChange={handleChange}
        onSubmit={async (formData: any) => {
          const getItem = (id: string) =>
            formData.item?.flatMap((group: any) => group.item || []).find((i: any) => i.linkId === id);

          const patientRef = getItem('patient')?.answer?.[0]?.valueReference?.reference;
          const imagingCode: Coding | undefined = getItem('imaging-type')?.answer?.[0]?.valueCoding;
          const bodyPart = getItem('imaging-body-part')?.answer?.[0]?.valueString;
          const laterality = getItem('imaging-laterality')?.answer?.[0]?.valueCoding?.display;
          const priority = getItem('request-priority')?.answer?.[0]?.valueCoding?.code;
          const reason = getItem('clinical-reason')?.answer?.[0]?.valueString;
          const history = getItem('clinical-history')?.answer?.[0]?.valueString;

          if (!patientRef || !imagingCode) {
            alert('❗ Missing required fields.');
            return;
          }

          const identifiers: Identifier[] = [];

          const nhs = selectedPatient?.identifier?.find((id) => id.system === 'https://fhir.nhs.uk/Id/nhs-number');
          if (nhs) {
            identifiers.push({ system: nhs.system, value: nhs.value });
          }

          const practitioner = await medplum.readResource('Practitioner', profile?.id as string);
          const gmc = practitioner.identifier?.find((id: any) => id.system === 'https://fhir.nhs.uk/Id/gmc-number');
          if (gmc) {
            identifiers.push({ system: gmc.system, value: gmc.value });
          }

          const request: ServiceRequest = {
            resourceType: 'ServiceRequest',
            status: 'active',
            intent: 'order',
            authoredOn: new Date().toISOString(),
            identifier: identifiers,
            subject: { reference: patientRef },
            category: [
              {
                coding: [
                  {
                    system: 'http://snomed.info/sct',
                    code: '363679005',
                    display: 'diagnostic-imaging',
                  },
                ],
              },
            ],
            code: { coding: [imagingCode] },
            priority: priority?.toLowerCase() as any,
            reasonCode: reason ? [{ text: reason }] : undefined,
            orderDetail: bodyPart ? [{ text: bodyPart }] : undefined,
            note: [
              ...(history ? [{ text: `Clinical history: ${history}` }] : []),
              ...(bodyPart ? [{ text: `Body part: ${bodyPart}` }] : []),
              ...(laterality ? [{ text: `Laterality: ${laterality}` }] : []),
            ],
            requester: {
              reference: `${profile?.resourceType}/${profile?.id}`,
              ...(gmc ? { identifier: gmc } : {}),
            },
          };

          medplum
            .createResource(request)
            .then(() => {
              alert('✅ Imaging order submitted!');
              window.location.reload();
            })
            .catch((err) => {
              console.error('❌ Submission error:', err);
              alert('❌ Failed to submit');
            });
        }}
      />
    </Document>
  );
}
