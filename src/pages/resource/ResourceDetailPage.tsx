import { Stack, Title, Card, Text, Divider } from '@mantine/core';
import { getDisplayString } from '@medplum/core';
import { ResourceTable, useMedplum, useResource } from '@medplum/react';
import { Appointment, DocumentReference } from '@medplum/fhirtypes';
import { JSX, useEffect, useState } from 'react';
import { useParams } from 'react-router';

export function ResourceDetailPage(): JSX.Element | null {
  const { resourceType, id } = useParams();
  const resource = useResource({ reference: `${resourceType}/${id}` });
  const medplum = useMedplum();
  const [documents, setDocuments] = useState<DocumentReference[] | null>(null);

  useEffect(() => {
    if (resource?.resourceType === 'Appointment' && resource.id) {
      medplum
        .searchResources('DocumentReference', '_count=50&_sort=-_lastUpdated')
        .then((docs) => {
          const matching = docs.filter((doc) =>
            doc.context?.related?.some(
              (rel) => rel.reference === `Appointment/${resource.id}`
            )
          );
          setDocuments(matching);
        })
        .catch((err) => {
          console.error('Error fetching DocumentReferences:', err);
          setDocuments([]);
        });
    }
  }, [resource?.resourceType, resource?.id, medplum]);

  if (!resource) {
    return null;
  }

  return (
    <Stack>
      <Title>{getDisplayString(resource)}</Title>
      <ResourceTable key={`${resourceType}/${id}`} value={resource} />

      {resource.resourceType === 'Appointment' && (
        <div>
          <Divider my="lg" />
          <Title order={3}>Associated Documents</Title>
          {documents === null ? (
            <Text mt="sm">Loading documents...</Text>
          ) : documents.length === 0 ? (
            <Text mt="sm">No associated documents found.</Text>
          ) : (
            <Stack mt="sm">
              {documents.flatMap((doc) =>
                doc.content?.map((contentItem, idx) => (
                  <Card key={`${doc.id}-${idx}`} shadow="xs" padding="md" withBorder>
                    <Text size="sm" fw={500}>
                      {contentItem.attachment.title || `Document ${idx + 1}`}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {doc.type?.text || 'Document'}
                    </Text>
                    <a
                      href={contentItem.attachment.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View Document
                    </a>
                  </Card>
                )) ?? []
              )}
            </Stack>
          )}
        </div>
      )}
    </Stack>
  );
}
