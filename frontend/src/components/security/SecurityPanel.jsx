import { useCallback, useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import axios from "../../utils/axios";
import { errorMessage } from "../../utils/errors";
import EnrollTotp from "../auth/EnrollTotp";
import RecoveryCodes from "../auth/RecoveryCodes";

const formatDate = (date) => (date ? new Date(date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }) : "jamais");

// Protection of the signed-in account: 2FA, passkeys, trusted devices, open sessions
export default function SecurityPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(null); // action waiting for the password
  const [enrolment, setEnrolment] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState(null);

  const load = useCallback(async () => {
    try {
      setData((await axios.get("/api/account")).data);
    } catch (err) {
      setError(errorMessage(err, "La sécurité du compte n'a pas été chargée."));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!data) return error ? <Alert severity="error">{error}</Alert> : null;
  const { twoFactor } = data;

  const ACTIONS = {
    enable: {
      title: "Activer la double authentification",
      run: async (body) => setEnrolment((await axios.post("/api/account/totp/setup", body)).data),
    },
    disable: {
      title: "Désactiver la double authentification",
      run: (body) => axios.post("/api/account/totp/disable", body),
    },
    recovery: {
      title: "Nouveaux codes de secours",
      run: async (body) => setRecoveryCodes((await axios.post("/api/account/recovery-codes", body)).data.recoveryCodes),
    },
    passkey: {
      title: "Ajouter une clé d'accès",
      withName: true,
      run: async ({ password, name }) => {
        const { data: optionsJSON } = await axios.post("/api/account/passkeys/options", { password });
        await axios.post("/api/account/passkeys", { response: await startRegistration({ optionsJSON }), name });
      },
    },
  };

  const remove = async (kind, id) => {
    setError("");
    try {
      await axios.delete(`/api/account/${kind}/${id}`);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Rien n'a été retiré."));
    }
  };

  const items = (kind, list, describe) => (
    <List dense disablePadding>
      {list.map((item) => (
        <ListItem
          key={item.id}
          disableGutters
          secondaryAction={item.current ? <Chip size="small" label="Cette session" /> : <Button size="small" color="error" onClick={() => remove(kind, item.id)}>Retirer</Button>}
        >
          <ListItemText sx={{ mr: 9 }} primary={item.name || item.device} secondary={describe(item)} />
        </ListItem>
      ))}
      {list.length === 0 && <Typography variant="body2" color="text.secondary">Aucun élément</Typography>}
    </List>
  );

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error">{error}</Alert>}
      <section>
        <Typography variant="h6">Double authentification</Typography>
        {!twoFactor.available && <Alert severity="info">Elle n'est pas configurée sur le serveur.</Alert>}
        {twoFactor.enabled ? (
          <>
            <Typography>Activée. Codes de secours restants : {twoFactor.recoveryCodesLeft}.</Typography>
            <Button onClick={() => setPending("recovery")}>Nouveaux codes de secours</Button>
            {!twoFactor.required && <Button color="error" onClick={() => setPending("disable")}>Désactiver</Button>}
          </>
        ) : twoFactor.available && (
          <>
            <Typography>Un code du téléphone est demandé en plus du mot de passe.</Typography>
            <Button variant="contained" onClick={() => setPending("enable")}>Activer</Button>
          </>
        )}
      </section>
      <section>
        <Typography variant="h6">Clés d'accès</Typography>
        <Typography variant="body2">Connexion par empreinte, visage ou code de l'appareil, sans mot de passe.</Typography>
        {items("passkeys", data.passkeys, (p) => `Ajoutée le ${formatDate(p.createdAt)}, utilisée : ${formatDate(p.lastUsedAt)}`)}
        {data.passkeysAvailable && <Button variant="outlined" onClick={() => setPending("passkey")}>Ajouter une clé</Button>}
      </section>
      <section>
        <Typography variant="h6">Appareils de confiance</Typography>
        {items("devices", data.devices, (d) => `Depuis le ${formatDate(d.createdAt)}, utilisé : ${formatDate(d.lastUsedAt)}`)}
      </section>
      <section>
        <Typography variant="h6">Sessions ouvertes</Typography>
        {items("sessions", data.sessions, (s) => `Ouverte le ${formatDate(s.createdAt)}, adresse ${s.ip}`)}
      </section>

      {pending && (
        <ConfirmDialog
          action={ACTIONS[pending]}
          onClose={() => setPending(null)}
          onDone={() => { setPending(null); load(); }}
        />
      )}
      <Dialog open={!!enrolment || !!recoveryCodes} maxWidth="xs" fullWidth>
        <DialogTitle>{enrolment ? "Activer la double authentification" : "Codes de secours"}</DialogTitle>
        <DialogContent>
          {enrolment && <EnrollTotp enrolment={enrolment} onDone={() => { setEnrolment(null); load(); }} />}
          {recoveryCodes && <RecoveryCodes codes={recoveryCodes} onDone={() => { setRecoveryCodes(null); load(); }} />}
        </DialogContent>
        {enrolment && <DialogActions><Button onClick={() => { setEnrolment(null); load(); }}>Fermer</Button></DialogActions>}
      </Dialog>
    </Stack>
  );
}

// Asks for the password again before a change of the account protection
function ConfirmDialog({ action, onClose, onDone }) {
  const [form, setForm] = useState({ password: "", name: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (event) => setForm((f) => ({ ...f, [event.target.name]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await action.run(form);
      onDone();
    } catch (err) {
      setError(err.name === "NotAllowedError" || err.name === "InvalidStateError" ? "La clé n'a pas été ajoutée." : errorMessage(err, "Action refusée."));
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <form onSubmit={submit}>
        <DialogTitle>{action.title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {action.withName && <TextField name="name" label="Nom de la clé" placeholder="Téléphone de Marie" value={form.name} onChange={change} required />}
            <TextField name="password" label="Mot de passe actuel" type="password" value={form.password} onChange={change} required autoFocus={!action.withName} slotProps={{ htmlInput: { autoComplete: "current-password" } }} />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Annuler</Button>
          <Button type="submit" variant="contained" disabled={busy}>Continuer</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
