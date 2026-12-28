import { useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import { api, emit } from '../../api/client';
import type { SimilarClient } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { clientName, describeAnimal } from '../../lib/animals';
import FormDialog from '../../ui/FormDialog';
import Icon from '../../ui/Icon';
import SpeciesIcon from '../../ui/SpeciesIcon';
import Tag from '../../ui/Tag';
import { animalPairs, finalName, firstSelection, isArchived, mergedClient, mergeRows, toggle, type Row, type Selection, type Side } from './merge';
import type { AnimalFile, ClientFile } from './visits';

const CHOSEN = '#FCF0F9';
const COLUMNS = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' };
const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;
const visitCount = (animals: AnimalFile[]) => animals.reduce((sum, a) => sum + (a.appointments?.length || 0), 0);
const plain = (name: string) => name.replace(/\([^)]*\)?/g, '').normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();
// Said by the field, or by a note in the name: "Rio (décédé)"
const isDead = ({ nom, decede }: AnimalFile) => Boolean(decede) || /d[ée]c[ée]d/i.test(nom);
const isExpected = ({ appointments = [] }: AnimalFile) => appointments.some(({ start }) => new Date(start) > new Date());

// Joined at first: same name and species, and breeds that agree ("Caniche" and "Caniche toy", or one of them unknown)
function looksSame(one: AnimalFile, two: AnimalFile) {
  const [a, b] = [plain(one.race || ''), plain(two.race || '')];
  return plain(one.nom) === plain(two.nom) && plain(one.espece) === plain(two.espece) && (a.includes(b) || b.includes(a));
}

type Similar = Pick<SimilarClient, '_id' | 'similar'>;
// clientId: the client that stays ; similar: the other one
type Props = { clientId: string; similar: Similar; onClose: () => void };
const fileUrl = (id: string) => `/api/clients/${id}?withAnimaux=true&withAppointments=true`;
const FAILURE = { failure: "Les fiches n'ont pas été chargées." };

export default function MergeDialog({ clientId, similar, onClose }: Props) {
  const { data: client, error: clientError } = useFetch<ClientFile>(fileUrl(clientId), FAILURE);
  const { data: other, error } = useFetch<ClientFile>(fileUrl(similar._id), FAILURE);
  if (client && other) return <Merge clients={[client, other]} similar={similar} onClose={onClose} />;
  return error || clientError ? <Dialog open onClose={onClose}><DialogContent><Alert severity="error">{error || clientError}</Alert></DialogContent></Dialog> : null;
}

// Two clients side by side: what is framed goes to the final client. The one of the page stays, the other is deleted.
function Merge({ clients: loaded, similar, onClose }: { clients: [ClientFile, ClientFile]; similar: Similar; onClose: () => void }) {
  // As they were when opened: a change made elsewhere does not move the tiles
  const [clients] = useState(loaded);
  const [rows] = useState(() => mergeRows(clients));
  const [selection, setSelection] = useState(() => firstSelection(rows));
  const [pairs] = useState(() => animalPairs(clients[0], clients[1], similar));
  const animalOf = (side: Side, id: string) => clients[side].animaux.find((a) => a._id === id)!;
  const [same, setSame] = useState(() => pairs.map(([one, two]) => looksSame(animalOf(0, one), animalOf(1, two))));

  // Only asked when the two disagree. At first: dead, unless an appointment is planned
  const [dead, setDead] = useState(() => pairs.map(([one, two]) => {
    const both = [animalOf(0, one), animalOf(1, two)];
    return both.every(isDead) || (both.some(isDead) && !both.some(isExpected));
  }));

  const animals = clients[0].animaux.length + clients[1].animaux.length - same.filter(Boolean).length;
  const visits = visitCount(clients[0].animaux) + visitCount(clients[1].animaux);
  const alone = (side: Side) => clients[side].animaux.filter((a) => !pairs.some((pair) => pair[side] === a._id));

  const save = async () => {
    await api.post(`/api/clients/${clients[0]._id}/merge`, {
      other: clients[1]._id, client: mergedClient(clients, rows, selection), sameAnimals: pairs.map((pair, i) => ({ animals: pair, decede: dead[i] })).filter((_, i) => same[i]),
    });
    emit('changed');
    emit('done', 'Fiches fusionnées');
    onClose();
  };

  return (
    <FormDialog title="Fusionner deux fiches" submit="Fusionner" failure="Les fiches n'ont pas été fusionnées." onSubmit={save} onClose={onClose} wide>
      <Box sx={{ color: colors.muted, pb: '12px' }}>Touchez ce que vous voulez garder : ce qui est encadré ira sur la fiche finale.</Box>
      <Box sx={{ ...COLUMNS, position: 'sticky', top: 0, zIndex: 2, bgcolor: '#fff', py: '8px', borderBottom: `1px solid ${colors.line}` }}>
        {clients.map((c) => (
          <Box key={c._id} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Box sx={{ fontSize: 16, fontWeight: 700 }}>{clientName(c)} {c.archive && <Tag>Archivé</Tag>}</Box>
            <Box sx={{ color: colors.muted, fontSize: 13 }}>{plural(visitCount(c.animaux), 'rendez-vous', 'rendez-vous')}</Box>
          </Box>
        ))}
      </Box>

      {rows.map((row) => <Section key={row.name} title={row.title} hint={hintOf(row)} action={!row.required && <LeaveEmpty title={row.title} empty={!selection[row.name].length} onClick={() => setSelection((s) => ({ ...s, [row.name]: [] }))} />}><Tiles row={row} selection={selection} onToggle={(key) => setSelection((s) => toggle(s, row, key))} /></Section>)}

      {animals > 0 && (
        <Section title="Animaux" hint="tous gardés">
          {pairs.map(([one, two], i) => (
            <Box key={one} sx={{ ...COLUMNS, position: 'relative', borderRadius: '12px', transition: 'all .15s', ...(same[i] ? { gap: 0, border: `2px solid ${colors.primary}`, bgcolor: CHOSEN } : { border: '2px solid transparent' }) }}>
              <AnimalTile animal={animalOf(0, one)} joined={same[i]} />
              <AnimalTile animal={animalOf(1, two)} joined={same[i]} />
              {same[i] && isDead(animalOf(0, one)) !== isDead(animalOf(1, two)) && (
                <Box role="group" aria-label={`${animalOf(0, one).nom} : vivant ou décédé`} sx={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'center', gap: '8px', p: '0 14px 10px' }}>
                  {[false, true].map((value) => (
                    <ButtonBase
                      key={String(value)} aria-pressed={dead[i] === value} onClick={() => setDead((d) => d.map((v, j) => (j === i ? value : v)))}
                      sx={{ flex: '0 1 150px', minHeight: 44, gap: '6px', borderRadius: '12px', fontWeight: 600, border: '2px solid', transition: 'all .15s', bgcolor: '#fff', ...(dead[i] === value ? { borderColor: colors.primary, color: colors.text } : { borderColor: colors.line, color: colors.muted }) }}
                    >
                      {dead[i] === value && <Icon name="check" size={14} />}{value ? 'Décédé' : 'Vivant'}
                    </ButtonBase>
                  ))}
                </Box>
              )}
              <ButtonBase
                aria-pressed={same[i]} aria-label={`${animalOf(0, one).nom} et ${animalOf(1, two).nom} : même animal`} onClick={() => setSame((s) => s.map((value, j) => (j === i ? !value : value)))}
                sx={{ gridColumn: '1 / -1', justifySelf: 'center', minHeight: 44, px: '16px', gap: '8px', borderRadius: '22px', fontWeight: 600, fontSize: 13, mb: '8px', mt: same[i] ? 0 : '8px', border: `1px solid ${same[i] ? colors.primary : colors.field}`, bgcolor: same[i] ? colors.primary : '#fff', color: same[i] ? '#fff' : colors.text }}
              >
                <Icon name={same[i] ? 'check' : 'unlink'} size={16} />{same[i] ? 'Même animal, réunis en un seul' : 'Deux animaux différents'}
              </ButtonBase>
            </Box>
          ))}
          <Box sx={COLUMNS}>
            {([0, 1] as const).map((side) => <Box key={side} sx={{ display: 'grid', gap: '10px', alignContent: 'start' }}>{alone(side).map((a) => <AnimalTile key={a._id} animal={a} />)}</Box>)}
          </Box>
        </Section>
      )}

      <Box role="status" sx={{ mt: '18px', p: '14px 16px', borderRadius: '12px', bgcolor: colors.dark, color: '#fff', overflowWrap: 'anywhere' }}>
        <Box sx={{ color: colors.darkMuted, fontSize: 13 }}>Fiche finale</Box>
        <Box sx={{ fontSize: 17, fontWeight: 700 }}>{finalName(selection)} {isArchived(clients, selection) && <Tag>Archivé</Tag>}</Box>
        <Box sx={{ color: colors.darkText }}>{[plural(animals, 'animal', 'animaux'), `${plural(visits, 'rendez-vous', 'rendez-vous')} dans l'historique`].join(', ')}</Box>
      </Box>
    </FormDialog>
  );
}

const hintOf = ({ single, tiles }: Row) => (tiles.length < 2 ? '' : single ? 'un seul des deux' : 'un ou plusieurs');

// Nothing is kept for this line. Framed as the tiles are when it is the choice.
function LeaveEmpty({ title, empty, onClick }: { title: string; empty: boolean; onClick: () => void }) {
  return (
    <ButtonBase
      aria-pressed={empty} aria-label={`${title} : laisser vide`} onClick={onClick}
      sx={{ minHeight: 44, px: '14px', gap: '6px', borderRadius: '12px', fontSize: 13, fontWeight: 600, transition: 'all .15s', border: '2px solid', ...(empty ? { borderColor: colors.primary, bgcolor: CHOSEN, color: colors.text } : { borderColor: 'transparent', color: colors.muted, '&:hover': { borderColor: colors.line } }) }}
    >
      {empty && <Icon name="check" size={14} />}Laisser vide
    </ButtonBase>
  );
}

function Section({ title, hint, action, children }: { title: string; hint: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Box component="section" aria-label={title} sx={{ pt: '14px', display: 'grid', gap: '10px' }}>
      <Box sx={{ mb: '-4px', minHeight: action ? 44 : 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span><strong>{title}</strong> {hint && <Box component="span" sx={{ color: colors.muted, fontSize: 13 }}>{hint}</Box>}</span>
        {action}
      </Box>
      {children}
    </Box>
  );
}

// Tiles under the client they come from ; over both columns when it is the same value
function Tiles({ row, selection, onToggle }: { row: Row; selection: Selection; onToggle: (key: string) => void }) {
  const chosen = selection[row.name];
  const tile = ({ key, text, label }: Row['tiles'][number]) => {
    const rank = chosen.indexOf(key);
    const role = rank < 0 || chosen.length < 2 ? '' : row.name === 'mobiles' && rank === 0 ? 'Principal' : row.name === 'tel' && rank > 0 ? 'En commentaire' : '';
    return (
      <ButtonBase
        key={key} aria-pressed={rank >= 0} onClick={() => onToggle(key)}
        sx={{
          position: 'relative', width: '100%', minHeight: 52, justifyContent: 'flex-start', textAlign: 'left', p: '10px 34px 10px 14px', borderRadius: '12px', fontSize: 15, transition: 'all .15s',
          border: '2px solid', overflowWrap: 'anywhere', whiteSpace: 'pre-line',
          ...(rank >= 0 ? { borderColor: colors.primary, bgcolor: CHOSEN, color: colors.text, fontWeight: 600 } : { borderColor: colors.line, bgcolor: '#fff', color: colors.muted, '&:hover': { borderColor: colors.muted } }),
        }}
      >
        <Box component="span" sx={{ minWidth: 0 }}>{label && <Box component="span" sx={{ display: 'block', fontSize: 12, color: colors.muted }}>{label}</Box>}{text}{role && <Box component="span" sx={{ display: 'block', pt: '4px' }}><Tag tone="info">{role}</Tag></Box>}</Box>
        {rank >= 0 && <Box component="span" sx={{ position: 'absolute', top: 8, right: 8, width: 20, height: 20, borderRadius: '50%', bgcolor: colors.primary, color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="check" size={13} /></Box>}
      </ButtonBase>
    );
  };
  const both = row.tiles.filter(({ sides }) => sides.length === 2);
  const of = (side: Side) => row.tiles.filter(({ sides }) => sides.length === 1 && sides[0] === side);
  return (
    <>
      {both.map(tile)}
      {both.length < row.tiles.length && (
        <Box sx={COLUMNS}>
          {([0, 1] as const).map((side) => (
            <Box key={side} sx={{ display: 'grid', gap: '10px', alignContent: 'start', minWidth: 0 }}>
              {of(side).map(tile)}
              {!of(side).length && !both.length && <Box sx={{ minHeight: 52, borderRadius: '12px', border: `2px dashed ${colors.line}`, display: 'grid', placeItems: 'center', color: colors.muted, fontSize: 13 }}>—</Box>}
            </Box>
          ))}
        </Box>
      )}
    </>
  );
}

function AnimalTile({ animal, joined }: { animal: AnimalFile; joined?: boolean }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', p: '10px 14px', minWidth: 0, borderRadius: '12px', border: joined ? '1px solid transparent' : `1px solid ${colors.line}`, overflowWrap: 'anywhere' }}>
      <Box sx={{ color: animal.decede ? colors.muted : colors.primary, display: 'flex' }}><SpeciesIcon species={animal.espece} size={22} /></Box>
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ fontWeight: 700 }}>{animal.nom} {animal.decede && <Tag>Décédé</Tag>}</Box>
        <Box sx={{ color: colors.muted, fontSize: 13 }}>{describeAnimal({ espece: animal.espece, race: animal.race })}, {animal.appointments?.length || 0} RDV</Box>
      </Box>
    </Box>
  );
}
