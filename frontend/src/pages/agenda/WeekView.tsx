import { useMemo } from 'react';
import { Calendar, dateFnsLocalizer, type EventProps, type HeaderProps } from 'react-big-calendar';
import dragAndDrop, { type EventInteractionArgs } from 'react-big-calendar/lib/addons/dragAndDrop';
import { format, getDay, parse, startOfWeek } from 'date-fns';
import { fr } from 'date-fns/locale/fr';
import Box from '@mui/material/Box';
import type { Appointment } from '../../api/types';
import { appointmentLabel, behaviourTone, isNotable } from '../../lib/animals';
import { holidayName } from '../../lib/holidays';
import { hasReminder } from '../../lib/reminders';
import { DAY_END, defaultEnd, OPENING, shownUntil, type Slot } from '../../lib/schedule';
import { capitalize, dayName, dayNumber, fromCalendarDate, minutesOf, parisDay, parisTime, shortTime, timeOf, toCalendarDate, toInstant } from '../../lib/time';
import Icon from '../../ui/Icon';
import Tag from '../../ui/Tag';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import './week.css';

type CalendarEvent = { id: string; start: Date; end: Date; appointment?: Appointment };
type Props = {
  monday: string;
  appointments: Appointment[];
  selectedId?: string;
  draft?: Slot;
  onSelect: (appointment: Appointment) => void;
  onCreate: (slot: Slot) => void;
  onMove: (appointment: Appointment, slot: Slot) => void;
};

const localizer = dateFnsLocalizer({ format, parse, startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 1 }), getDay, locales: { fr } });
// CommonJS module: depending on the bundler, the function is the module or its "default" property
const withDragAndDrop = (dragAndDrop as unknown as { default?: typeof dragAndDrop }).default ?? dragAndDrop;
const DnDCalendar = withDragAndDrop<CalendarEvent>(Calendar<CalendarEvent>);
const FORMATS = { timeGutterFormat: 'H:mm', selectRangeFormat: ({ start, end }: { start: Date; end: Date }) => `${format(start, 'H:mm')} – ${format(end, 'H:mm')}` };
// Only the hours matter
const MIN = new Date(2000, 0, 1, 0, OPENING);
const now = () => toCalendarDate(new Date());

function toSlot(start: Date | string, end: Date | string): Slot {
  const from = fromCalendarDate(new Date(start));
  const to = fromCalendarDate(new Date(end));
  return { day: from.day, start: from.time, end: to.day === from.day ? to.time : timeOf(DAY_END) };
}

function EventCard({ event: { appointment, start, end } }: EventProps<CalendarEvent>) {
  const from = shortTime(fromCalendarDate(start).time);
  if (!appointment) return <div className="card"><div className="top"><strong>Nouveau</strong></div><div className="activity">{from} – {shortTime(fromCalendarDate(end).time)}</div></div>;
  const { animal, comment, title, reminder } = appointment;
  const notable = isNotable(animal?.comportement);
  return (
    <div className="card">
      <div className="top">
        <strong>{appointmentLabel(title, animal)}</strong>
        <span className="icons">{notable && <Icon name="warning" size={14} label={animal?.comportement} />}{hasReminder(reminder) && <span className="sms"><Icon name="message" size={14} label={reminder === 'planned' ? 'Rappel SMS prévu' : 'Rappel SMS envoyé'} /></span>}</span>
      </div>
      <div className="activity">{from} {comment}</div>
      {notable && <div className="behaviour"><Tag tone={behaviourTone(animal?.comportement)}>{animal?.comportement}</Tag></div>}
    </div>
  );
}

// Week on a computer: fills all the space it is given, without scroll bar
export default function WeekView({ monday, appointments, selectedId, draft, onSelect, onCreate, onMove }: Props) {
  const events = useMemo(() => {
    const list: CalendarEvent[] = appointments.map((appointment) => ({
      id: appointment._id, start: toCalendarDate(appointment.start), end: toCalendarDate(appointment.end), appointment,
    }));
    if (draft) list.push({ id: 'draft', start: toCalendarDate(toInstant(draft.day, draft.start)), end: toCalendarDate(toInstant(draft.day, draft.end)) });
    return list;
  }, [appointments, draft]);

  // Until 18:00, or later in a week with a later appointment
  const until = shownUntil([...appointments.map((a) => parisTime(a.end)), ...(draft ? [draft.end] : [])]);
  const max = useMemo(() => new Date(2000, 0, 1, 0, Math.min(until, 24 * 60 - 1)), [until]);

  const components = useMemo(() => ({
    event: EventCard,
    header: ({ date }: HeaderProps) => {
      const { day } = fromCalendarDate(date);
      const count = appointments.filter((a) => a.animalId && parisDay(a.start) === day).length;
      const holiday = holidayName(day);
      return (
        <div className={day === parisDay() ? 'day today' : 'day'}>
          <span>{capitalize(dayName(day))} {dayNumber(day)}</span>
          <span className={holiday ? 'holiday' : 'count'}>{holiday || (count > 0 && `${count} RDV`)}</span>
        </div>
      );
    },
  }), [appointments]);

  const move = ({ event, start, end }: EventInteractionArgs<CalendarEvent>) => {
    if (!event.appointment) return;
    const slot = toSlot(start, end);
    const { start: oldStart, end: oldEnd } = event.appointment;
    const unchanged = slot.day === parisDay(oldStart) && slot.start === parisTime(oldStart) && slot.end === parisTime(oldEnd);
    if (!unchanged && minutesOf(slot.end) > minutesOf(slot.start)) onMove(event.appointment, slot);
  };

  return (
    <Box className="week" sx={{ height: '100%', minHeight: 0 }}>
      <DnDCalendar
        localizer={localizer} culture="fr" formats={FORMATS} components={components}
        view="work_week" views={['work_week']} onView={() => {}} toolbar={false}
        date={toCalendarDate(toInstant(monday, '12:00'))} onNavigate={() => {}} getNow={now}
        min={MIN} max={max} step={15} timeslots={4} dayLayoutAlgorithm="no-overlap"
        events={events}
        eventPropGetter={({ id, appointment }) => ({
          className: [
            !appointment && 'draft', appointment && !appointment.animalId && 'free', appointment?.highlight && 'highlight', id === selectedId && 'selected',
          ].filter(Boolean).join(' '),
        })}
        dayPropGetter={(date) => ({ className: holidayName(fromCalendarDate(date).day) ? 'holiday-column' : undefined })}
        tooltipAccessor={({ appointment }) => (appointment ? [appointmentLabel(appointment.title, appointment.animal), appointment.comment, appointment.reminder === 'unreachable' && 'mobile manquant'].filter(Boolean).join(', ') : '')}
        selectable
        onSelectSlot={({ start, end, action }) => {
          const slot = toSlot(start, end);
          onCreate(action === 'select' ? slot : { ...slot, end: defaultEnd(slot.start) });
        }}
        onSelectEvent={({ appointment }) => { if (appointment) onSelect(appointment); }}
        onKeyPressEvent={({ appointment }, keyboard) => { if (appointment && ['Enter', ' '].includes((keyboard as unknown as KeyboardEvent).key)) onSelect(appointment); }}
        draggableAccessor={({ appointment }) => Boolean(appointment)} resizableAccessor={({ appointment }) => Boolean(appointment)}
        onEventDrop={move} onEventResize={move}
      />
    </Box>
  );
}
