import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { api, emit, errorMessage } from '../../api/client';
import type { SimilarClient } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { ageText, behaviourTone, clientName, describeAnimal, labelledPhone, mobilesOf, phoneLink, phoneText, priceText } from '../../lib/animals';
import { monthName, parisDay } from '../../lib/time';
import Card from '../../ui/Card';
import OtherMobiles from '../../ui/OtherMobiles';
import Icon, { type IconName } from '../../ui/Icon';
import Page from '../../ui/Page';
import SpeciesIcon from '../../ui/SpeciesIcon';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import AnimalDialog from './AnimalDialog';
import ClientDialog from './ClientDialog';
import ContactCard from './ContactCard';
import DistinctClients from './DistinctClients';
import DuplicateFlag from './DuplicateFlag';
import History from './History';
import MergeDialog from './MergeDialog';
import RemindersCard from './RemindersCard';
import { useSession } from '../../app/session';
import { useDuplicates } from './similar';
import { sortAnimals, visitsOf, visitSummary, type AnimalFile, type ClientFile } from './visits';

export default function ClientPage() {
  const { id = '' } = useParams();
  const { data: client, error } = useFetch<ClientFile>(`/api/clients/${encodeURIComponent(id)}?withAnimaux=true&withAppointments=true`, { failure: 'La fiche client n’a pas été chargée.' });
  if (!client) return <Page title="Client" back>{error && <Alert severity="error">{error}</Alert>}</Page>;
  return <ClientView key={client._id} client={client} error={error} />;
}

function ClientView({ client, error }: { client: ClientFile; error?: string }) {
  const phone = usePhone();
  const { smsEnabled } = useSession().settings;
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  // Animal open in the dialog ; 'new' for a new one
  const [animalId, setAnimalId] = useState<string>();
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const duplicates = useDuplicates(client._id);
  const [merging, setMerging] = useState<SimilarClient>();
  const distinct = <DistinctClients duplicates={duplicates} />;
  const animals = sortAnimals(client.animaux);
  const living = animals.filter((a) => !a.decede);

  const book = (animal: string) => navigate(`/agenda?rdv=nouveau&animal=${animal}`);
  const onBook = (event: React.MouseEvent<HTMLElement>) => {
    if (living.length === 1) book(living[0]._id);
    else setMenu(event.currentTarget);
  };
  const archive = async () => {
    try {
      await api.put(`/api/clients/${client._id}`, { archive: !client.archive });
      emit('changed');
    } catch (err) {
      emit('message', errorMessage(err, "Le client n'a pas été archivé."));
    }
  };

  const archiveButton = <Button onClick={archive}>{client.archive ? 'Désarchiver' : 'Archiver'}</Button>;
  const subtitle = client.createdAt && `Client depuis ${monthName(parisDay(client.createdAt))}`;
  const archived = client.archive && <Tag>Archivé</Tag>;
  const history = <History visits={visitsOf(animals)} />;
  const noAnimal = animals.length === 0 && <Box sx={{ color: colors.muted }}>Ajouter un animal pour prendre rendez-vous.</Box>;

  return (
    <Page
      title={clientName(client)} badge={<DuplicateFlag duplicates={duplicates} onMerge={setMerging} />} back
      subtitle={phone ? archived : <>{subtitle} {archived}</>}
      actions={phone
        ? <IconButton aria-label="Modifier le client" onClick={() => setEditing(true)}><Icon name="edit" size={20} /></IconButton>
        : <>{archiveButton}<Button variant="contained" color="primary" onClick={onBook} disabled={!living.length}><Icon name="plus" />Prendre rendez-vous</Button></>}
    >
      {error && <Alert severity="error" sx={{ mb: '14px' }}>{error}</Alert>}
      {phone ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: 15 }}>
          <Contact client={client} onBook={onBook} canBook={living.length > 0}>{distinct}</Contact>
          {smsEnabled && <RemindersCard client={client} />}
          <Card sx={{ pb: '4px' }}>
            <Box sx={{ fontWeight: 700, pb: '10px' }}>Animaux</Box>
            {noAnimal}
            {animals.map((animal) => (
              <ButtonBase key={animal._id} onClick={() => setAnimalId(animal._id)} sx={{ width: '100%', display: 'flex', gap: '12px', py: '12px', borderTop: `1px solid ${colors.line}`, textAlign: 'left', font: 'inherit' }}>
                <Box sx={{ color: animal.decede ? colors.muted : colors.primary, display: 'flex' }}><SpeciesIcon species={animal.espece} size={22} /></Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ fontWeight: 700 }}>{animal.nom} {animal.decede && <Tag>Décédé</Tag>}</Box>
                  <Box sx={{ color: colors.muted, fontSize: 14 }}>{[describeAnimal({ espece: animal.espece, race: animal.race }), animal.activiteDefault?.toLowerCase()].filter(Boolean).join(', ')}</Box>
                  {!animal.decede && <Box sx={{ color: colors.muted, fontSize: 13 }}>{visitSummary(animal)}</Box>}
                </Box>
                <strong>{priceText(animal.tarif)}</strong>
              </ButtonBase>
            ))}
            <Button sx={{ m: '6px 0 10px' }} onClick={() => setAnimalId('new')}><Icon name="plus" />Ajouter un animal</Button>
          </Card>
          <Card><Box sx={{ fontWeight: 700, pb: '8px' }}>Rendez-vous</Box>{history}</Card>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: colors.muted, fontSize: 13 }}>{subtitle}{archiveButton}</Box>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '20px' }}>
          <Box sx={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <ContactCard client={client}>{distinct}</ContactCard>
            <Card title="Animaux" action={<Button onClick={() => setAnimalId('new')}><Icon name="plus" />Ajouter un animal</Button>}>
              {noAnimal}
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: '12px' }}>
                {animals.map((animal) => <AnimalCard key={animal._id} animal={animal} onEdit={() => setAnimalId(animal._id)} />)}
              </Box>
            </Card>
            <Card title="Historique">{history}</Card>
          </Box>
          {smsEnabled && <Box sx={{ flex: '1 1 320px', minWidth: 0 }}><RemindersCard client={client} /></Box>}
        </Box>
      )}
      <Menu open={Boolean(menu)} anchorEl={menu} onClose={() => setMenu(null)}>
        {living.map((animal) => <MenuItem key={animal._id} onClick={() => book(animal._id)} sx={{ minHeight: 44 }}>{animal.nom}</MenuItem>)}
      </Menu>
      {merging && <MergeDialog clientId={client._id} similar={merging} onClose={() => setMerging(undefined)} />}
      {editing && <ClientDialog client={client} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
      {animalId && <AnimalDialog key={animalId} client={client} animal={animals.find((a) => a._id === animalId)} onClose={() => setAnimalId(undefined)} />}
    </Page>
  );
}

function AnimalCard({ animal, onEdit }: { animal: AnimalFile; onEdit: () => void }) {
  return (
    <Box sx={{ border: `1px solid ${colors.line}`, borderRadius: '10px', p: '14px', display: 'flex', flexDirection: 'column', gap: '8px', bgcolor: animal.decede ? colors.page : '#fff' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 17, fontWeight: 700, minWidth: 0, overflowWrap: 'anywhere' }}>
          <Box sx={{ color: animal.decede ? colors.muted : colors.primary, display: 'flex' }}><SpeciesIcon species={animal.espece} size={20} /></Box>{animal.nom}
        </Box>
        <IconButton aria-label={`Modifier ${animal.nom}`} onClick={onEdit}><Icon name="edit" /></IconButton>
      </Box>
      <Box sx={{ color: colors.muted }}>{describeAnimal(animal, [ageText(animal.dateNaissance)])}</Box>
      <Box sx={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {animal.decede && <Tag>Décédé</Tag>}
        {animal.comportement && <Tag tone={behaviourTone(animal.comportement)}>{animal.comportement}</Tag>}
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: '8px', mt: 'auto' }}><span>{animal.activiteDefault}</span><strong>{priceText(animal.tarif)}</strong></Box>
      <Box sx={{ color: colors.muted, fontSize: 13 }}>{visitSummary(animal)}</Box>
    </Box>
  );
}

const action = { flex: '1 1 0', height: 64, borderRadius: '12px', textDecoration: 'none', display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 600, fontSize: 13, bgcolor: '#fff', border: `1px solid ${colors.field}`, color: colors.text };

// Phone: call, text or book in one tap, then the contact details
function Contact({ client, onBook, canBook, children }: { client: ClientFile; onBook: (event: React.MouseEvent<HTMLElement>) => void; canBook: boolean; children?: ReactNode }) {
  const main = client.mobile || client.tel;
  const { rue, codePostal, ville } = client.adresse || {};
  const address = [rue, [codePostal, ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const link = (href: string, icon: IconName, text: string, sx = {}) => <ButtonBase component="a" href={href} sx={{ ...action, ...sx }}><Icon name={icon} size={20} />{text}</ButtonBase>;
  return (
    <>
      <Box sx={{ display: 'flex', gap: '8px' }}>
        {main && link(`tel:${phoneLink(main)}`, 'phone', 'Appeler', { bgcolor: colors.success, borderColor: colors.success, color: '#fff' })}
        {client.mobile && link(`sms:${phoneLink(client.mobile)}`, 'message', 'SMS')}
        <ButtonBase onClick={onBook} disabled={!canBook} sx={{ ...action, '&.Mui-disabled': { opacity: 0.5 } }}><Icon name="plus" size={20} />Rendez-vous</ButtonBase>
      </Box>
      <Card sx={{ display: 'flex', flexDirection: 'column', gap: '4px', color: colors.muted, overflowWrap: 'anywhere' }}>
        <Box sx={{ fontSize: 17, fontWeight: 700, color: colors.text }}>{client.mobile ? labelledPhone(mobilesOf(client)[0]) : phoneText(main) || 'Sans téléphone'}</Box>
        <OtherMobiles client={client} />
        {client.mobile && client.tel && <Box component="a" href={`tel:${phoneLink(client.tel)}`} sx={{ display: 'flex', alignItems: 'center', minHeight: 44 }}>Fixe : {phoneText(client.tel)}</Box>}
        {client.email && <Box component="a" href={`mailto:${client.email}`} sx={{ display: 'flex', alignItems: 'center', minHeight: 44 }}>{client.email}</Box>}
        {address && <span>{address}</span>}
        {client.commentaire && <Box component="span" sx={{ whiteSpace: 'pre-line' }}>{client.commentaire}</Box>}
        {children}
      </Card>
    </>
  );
}
