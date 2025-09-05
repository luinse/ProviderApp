import { Box, Button, Group, Title } from '@mantine/core';
import { useDisclosure, usePrevious } from '@mantine/hooks';
import { getReferenceString } from '@medplum/core';
import { Appointment, Practitioner, Schedule, Slot, Extension } from '@medplum/fhirtypes';
import { useMedplum, useMedplumProfile } from '@medplum/react';
import dayjs from 'dayjs';
import { JSX, useCallback, useEffect, useState } from 'react';
import { Calendar, dayjsLocalizer, Event } from 'react-big-calendar';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { useNavigate } from 'react-router';
import { BlockAvailability } from '../../components/schedule/BlockAvailability';
import { CreateAppointment } from '../../components/schedule/CreateAppointment';
import { CreateUpdateSlot } from '../../components/schedule/CreateUpdateSlot';
import { SetAvailability } from '../../components/schedule/SetAvailability';
import { SlotDetails } from '../../components/schedule/SlotDetails';

function getClinicianLink(appointment: Appointment): string | undefined {
  return appointment.extension?.find(
    (ext: Extension) =>
      ext.url === 'https://example.org/fhir/StructureDefinition/appointment-videocall-clinician'
  )?.valueUrl;
}

function CustomAgendaItem({ event }: { event: Event }): JSX.Element {
  const appt = event.resource as Appointment;
  const patientName = appt.participant?.find((p) => p.actor?.reference?.startsWith('Patient/'))?.actor?.display;
  const link = getClinicianLink(appt);
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
      <span>{patientName ?? 'Appointment'}</span>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer">
          Video Link
        </a>
      ) : (
        <span style={{ color: '#aaa' }}>No Link</span>
      )}
    </div>
  );
}

async function getAllSlots(medplum: ReturnType<typeof useMedplum>, scheduleId: string): Promise<Slot[]> {
  const slots: Slot[] = [];
  for await (const page of medplum.searchResourcePages('Slot', {
    schedule: `Schedule/${scheduleId}`,
    _count: '100',
    _sort: '_lastUpdated',
  })) {
    for (const slot of page) {
      if (slot.resourceType === 'Slot') {
        slots.push(slot);
      }
    }
  }
  return slots;
}

export function VHSchedule(): JSX.Element {
  const navigate = useNavigate();
  const medplum = useMedplum();
  const profile = useMedplumProfile() as Practitioner;
  const [schedule, setSchedule] = useState<Schedule | undefined>();
  const prevSchedule = usePrevious(schedule);
  const prevProfile = usePrevious(profile);
  const [shouldRefreshCalendar, setShouldRefreshCalendar] = useState(true);
  const [slots, setSlots] = useState<Slot[]>();
  const [appointments, setAppointments] = useState<Appointment[]>();
  const [selectedEvent, setSelectedEvent] = useState<Event>();
  const [blockAvailabilityOpened, blockAvailabilityHandlers] = useDisclosure(false);
  const [setAvailabilityOpened, setAvailabilityHandlers] = useDisclosure(false);
  const [slotDetailsOpened, slotDetailsHandlers] = useDisclosure(false);
  const [createUpdateSlotOpened, createUpdateSlotHandlers] = useDisclosure(false);
  const [createAppointmentOpened, createAppointmentHandlers] = useDisclosure(false);

  useEffect(() => {
    if (medplum.isLoading() || !profile) return;
    medplum
      .searchOne('Schedule', { actor: getReferenceString(profile) })
      .then((foundSchedule) => {
        if (foundSchedule) {
          setSchedule(foundSchedule);
        } else {
          medplum
            .createResource({
              resourceType: 'Schedule',
              actor: [{ reference: getReferenceString(profile) }],
              active: true,
            })
            .then(setSchedule)
            .catch(console.error);
        }
      })
      .catch(console.error);
  }, [medplum, profile]);

  useEffect(() => {
    if ((schedule && prevSchedule?.id !== schedule.id) || (profile && prevProfile?.id !== profile.id)) {
      setShouldRefreshCalendar(true);
    }
  }, [schedule, profile, prevSchedule?.id, prevProfile?.id]);

  useEffect(() => {
    async function loadData(): Promise<void> {
      try {
        if (!schedule?.id) return;
        const [allSlots, appointmentsData] = await Promise.all([
          getAllSlots(medplum, schedule.id),
          medplum.searchResources('Appointment', {
            actor: getReferenceString(profile as Practitioner),
          }),
        ]);
        setSlots(allSlots);
        setAppointments(appointmentsData);
        setShouldRefreshCalendar(false);
      } catch (err) {
        console.error(err);
      }
    }
    if (shouldRefreshCalendar) {
      loadData();
    }
  }, [shouldRefreshCalendar, medplum, schedule, profile]);

  const slotEvents: Event[] = (slots ?? [])
    .filter((slot) => slot.status === 'free' || slot.status === 'busy-unavailable')
    .map((slot) => ({
      title: slot.status === 'free' ? 'Available' : 'Blocked',
      start: new Date(slot.start),
      end: new Date(slot.end),
      resource: slot,
    }));

  const appointmentEvents: Event[] = (appointments ?? [])
    .filter((appt) => appt.status !== 'cancelled')
    .map((appt) => {
      const patient = appt.participant?.find((p) => p.actor?.reference?.startsWith('Patient/'));
      const statusSuffix = ['booked', 'arrived', 'fulfilled'].includes(appt.status ?? '') ? '' : ` (${appt.status})`;
      return {
        title: `${patient?.actor?.display ?? 'Appointment'}${statusSuffix}`,
        start: new Date(appt.start as string),
        end: new Date(appt.end as string),
        resource: appt,
      };
    });

  const handleSelectSlot = useCallback(
    (event: Event & { action?: string }) => {
      if (event.action !== 'select') return;
      setSelectedEvent(event);
      createUpdateSlotHandlers.open();
    },
    [createUpdateSlotHandlers]
  );

  const handleSelectEvent = useCallback(
    (event: Event) => {
      const { resourceType, status, id } = event.resource;
      if (resourceType === 'Slot') {
        setSelectedEvent(event);
        if (status === 'free') {
          createAppointmentHandlers.open();
        } else {
          slotDetailsHandlers.open();
        }
      } else if (resourceType === 'Appointment') {
        navigate(`/Appointment/${id}`);
      }
    },
    [createAppointmentHandlers, slotDetailsHandlers, navigate]
  );

  const eventStyleGetter = (event: Event) => {
    const resource = event.resource;
    if (resource.resourceType === 'Appointment') {
      const status = resource.status;
      let backgroundColor = '#a2d5a2'; // Booked

      if (status === 'fulfilled') {
        backgroundColor = '#66bb6a'; // Medium green
      } else if (status === 'noshow' || status === 'no-show') {
        backgroundColor = '#f28b82'; // Soft red
      }

      return { style: { backgroundColor, color: 'white' } };
    }

    if (resource.resourceType === 'Slot') {
      return {
        style: {
          backgroundColor: resource.status === 'free' ? '#add8e6' : '#d3d3d3',
          color: 'black',
        },
      };
    }

    return {};
  };

  if (!schedule) {
    return <div>Loading schedule...</div>;
  }

  return (
    <Box p="md" style={{ height: '100vh', backgroundColor: 'white' }}>
      <Title order={1} mb="lg">
        VH Schedule
      </Title>
      <Group mb="lg">
        <Button size="sm" onClick={setAvailabilityHandlers.open}>
          Set Availability
        </Button>
        <Button size="sm" onClick={blockAvailabilityHandlers.open}>
          Block Availability
        </Button>
      </Group>

      {/* Legend */}
      <Box mb="md">
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: 16, height: 16, backgroundColor: '#a2d5a2', marginRight: 8 }}></div>
            Booked Appointment
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: 16, height: 16, backgroundColor: '#66bb6a', marginRight: 8 }}></div>
            Fulfilled Appointment
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: 16, height: 16, backgroundColor: '#f28b82', marginRight: 8 }}></div>
            No-show Appointment
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: 16, height: 16, backgroundColor: '#add8e6', marginRight: 8 }}></div>
            Available Slot
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: 16, height: 16, backgroundColor: '#d3d3d3', marginRight: 8 }}></div>
            Blocked Slot
          </div>
        </div>
      </Box>

      <Box style={{ height: 'calc(100vh - 260px)' }}>
        <Calendar
          defaultView="week"
          views={['month', 'week', 'day', 'agenda']}
          localizer={dayjsLocalizer(dayjs)}
          events={appointmentEvents}
          backgroundEvents={slotEvents}
          eventPropGetter={eventStyleGetter}
          onSelectSlot={handleSelectSlot}
          onSelectEvent={handleSelectEvent}
          scrollToTime={new Date()}
          style={{ height: '100%' }}
          selectable
          components={{ agenda: { event: CustomAgendaItem } }}
        />
      </Box>

      <SetAvailability schedule={schedule} opened={setAvailabilityOpened} handlers={setAvailabilityHandlers} />
      <BlockAvailability
        schedule={schedule}
        opened={blockAvailabilityOpened}
        handlers={blockAvailabilityHandlers}
        onBlocked={() => setShouldRefreshCalendar(true)}
      />
      <CreateUpdateSlot
        schedule={schedule}
        event={selectedEvent}
        opened={createUpdateSlotOpened}
        handlers={createUpdateSlotHandlers}
        onSlotsUpdated={() => setShouldRefreshCalendar(true)}
      />
      <SlotDetails
        schedule={schedule}
        event={selectedEvent}
        opened={slotDetailsOpened}
        handlers={slotDetailsHandlers}
        onSlotsUpdated={() => setShouldRefreshCalendar(true)}
      />
      <CreateAppointment
        schedule={schedule}
        event={selectedEvent}
        opened={createAppointmentOpened}
        handlers={createAppointmentHandlers}
        onAppointmentsUpdated={() => setShouldRefreshCalendar(true)}
      />
    </Box>
  );
}
