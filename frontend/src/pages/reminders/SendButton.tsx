import { useState } from 'react';
import Button from '@mui/material/Button';
import { emit, errorMessage } from '../../api/client';
import type { ReminderRow } from '../../api/types';
import { clientName } from '../../lib/animals';
import { sendReminders } from '../../lib/reminders';
import { relativeInstant } from '../../lib/time';
import Confirm from '../../ui/Confirm';
import Icon from '../../ui/Icon';

const FAILURE = "Le rappel n'a pas été envoyé.";
type Props = { day: string; row: ReminderRow; label?: string; again?: string; disabled?: boolean; fullWidth?: boolean };

// Sends the reminder of a client. A message already sent, or perhaps sent, asks for a confirmation.
export default function SendButton({ day, row: { client, state, reminder }, label = 'Envoyer', again = 'Renvoyer', disabled, fullWidth }: Props) {
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  if (!['planned', 'todo', 'sent', 'delivered', 'changed', 'failed'].includes(state)) return null;

  const failed = state === 'failed';
  const send = () => sendReminders(day, [{ client, known: failed ? 0 : reminder?.count }]);
  const sendNow = async () => {
    setBusy(true);
    try {
      await send();
    } catch (error) {
      emit('message', errorMessage(error, FAILURE));
    }
    setBusy(false);
  };
  return (
    <>
      <Button onClick={reminder ? () => setAsking(true) : sendNow} disabled={disabled || busy} fullWidth={fullWidth}>
        <Icon name="message" />{failed ? 'Réessayer' : reminder ? again : label}
      </Button>
      {asking && reminder && (
        <Confirm
          harmless title={failed ? 'Réessayer' : 'Renvoyer le rappel'} confirm={failed ? 'Réessayer' : 'Renvoyer'} failure={FAILURE} run={send} onClose={() => setAsking(false)}
          text={failed
            ? `Le dernier envoi à ${clientName(client)} a échoué : ${reminder.error || 'raison inconnue'}.`
            : `${clientName(client)} a déjà reçu un rappel pour ce jour (${relativeInstant(reminder.at)}). Un autre SMS partira tout de suite.`}
        />
      )}
    </>
  );
}
