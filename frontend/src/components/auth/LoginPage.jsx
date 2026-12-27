import { useEffect, useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import axios from "../../utils/axios";
import { errorMessage } from "../../utils/errors";
import EnrollTotp from "./EnrollTotp";

const TITLES = {
  login: "Connexion",
  totp: "Code de vérification",
  recovery: "Code de secours",
  reset: "Nouveau mot de passe",
  enroll: "Double authentification obligatoire",
};
const MIN_PASSWORD_LENGTH = 12;

// Sign-in, step by step; the step is decided by the server (session.step)
export default function LoginPage({ session, onSession }) {
  const [step, setStep] = useState(session.step);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [enrolment, setEnrolment] = useState(null);
  const [form, setForm] = useState({ username: "", password: "", code: "", recoveryCode: "", newPassword: "", confirm: "", trustDevice: true });

  const change = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  };

  // Runs a request, then moves to the step answered by the server
  const run = async (request, failure) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await request();
      if (data.step === "full") return onSession(data);
      setStep(data.step);
      setForm((f) => ({ ...f, password: "", code: "", recoveryCode: "", newPassword: "", confirm: "" }));
      if (data.step === "login") setInfo("Mot de passe changé. Se connecter avec le nouveau.");
    } catch (err) {
      if (err.response?.status === 401 && step !== "login") {
        setStep("login");
        setError("Délai dépassé, recommencer la connexion.");
      } else {
        setError(err.name === "NotAllowedError" ? "Clé non utilisée." : errorMessage(err, failure));
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (step !== "enroll" || enrolment) return;
    axios.post("/api/account/totp/setup").then(({ data }) => setEnrolment(data), (err) => setError(errorMessage(err, "Activation impossible.")));
  }, [step, enrolment]);

  const submit = (event) => {
    event.preventDefault();
    if (step === "login") return run(() => axios.post("/api/auth/login", { username: form.username, password: form.password }), "Connexion refusée.");
    if (step === "totp") return run(() => axios.post("/api/auth/totp", { code: form.code, trustDevice: form.trustDevice }), "Connexion refusée.");
    if (step === "recovery") return run(() => axios.post("/api/auth/totp", { recoveryCode: form.recoveryCode, trustDevice: form.trustDevice }), "Connexion refusée.");
    if (form.newPassword.length < MIN_PASSWORD_LENGTH) return setError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`);
    if (form.newPassword !== form.confirm) return setError("Les mots de passe ne correspondent pas.");
    return run(() => axios.post("/api/auth/password", { newPassword: form.newPassword }), "Le mot de passe n'a pas été changé.");
  };

  const signInWithPasskey = () => run(async () => {
    const { data: optionsJSON } = await axios.post("/api/auth/passkey/options");
    return axios.post("/api/auth/passkey", { response: await startAuthentication({ optionsJSON }) });
  }, "Connexion refusée.");

  const backToLogin = () => {
    axios.post("/api/auth/logout").catch(() => {});
    setError("");
    setStep("login");
  };

  const field = (name, label, props = {}, htmlInput = {}) => (
    <TextField name={name} label={label} value={form[name]} onChange={change} required fullWidth slotProps={{ htmlInput }} {...props} />
  );
  const secondStep = step === "totp" || step === "recovery";

  return (
    <Dialog open maxWidth="xs" fullWidth>
      <DialogTitle>{TITLES[step]}</DialogTitle>
      <DialogContent>
        {step === "enroll" ? (
          <>
            {error && <Alert severity="error">{error}</Alert>}
            {enrolment && <EnrollTotp enrolment={enrolment} onDone={() => run(() => axios.get("/api/auth/me"), "Connexion refusée.")} />}
          </>
        ) : (
          <Stack component="form" onSubmit={submit} spacing={2} sx={{ pt: 1 }}>
            {step === "login" && session.passkeys && (
              <>
                <Button variant="contained" onClick={signInWithPasskey} disabled={busy}>Utiliser l'empreinte ou une clé</Button>
                <Divider>ou avec le mot de passe</Divider>
              </>
            )}
            {step === "login" && field("username", "Nom d'utilisateur", { autoFocus: true, key: "username" }, { autoComplete: "username", autoCapitalize: "none" })}
            {step === "login" && field("password", "Mot de passe", { type: "password", key: "password" }, { autoComplete: "current-password" })}
            {step === "totp" && <Typography>Saisir le code à 6 chiffres de l'application d'authentification.</Typography>}
            {step === "totp" && field("code", "Code", { autoFocus: true, key: "code" }, { inputMode: "numeric", autoComplete: "one-time-code", maxLength: 7 })}
            {step === "recovery" && field("recoveryCode", "Code de secours", { autoFocus: true, key: "recovery" }, { autoComplete: "off", autoCapitalize: "characters" })}
            {secondStep && (
              <FormControlLabel
                control={<Checkbox name="trustDevice" checked={form.trustDevice} onChange={change} />}
                label={`Faire confiance à cet appareil ${session.trustedDeviceDays} jours`}
              />
            )}
            {step === "reset" && field("newPassword", "Nouveau mot de passe", { type: "password", autoFocus: true, key: "new", helperText: `${MIN_PASSWORD_LENGTH} caractères au moins` }, { autoComplete: "new-password" })}
            {step === "reset" && field("confirm", "Confirmer le mot de passe", { type: "password", key: "confirm" }, { autoComplete: "new-password" })}
            {info && <Alert severity="success">{info}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}
            <Button type="submit" variant="contained" disabled={busy}>{step === "login" ? "Continuer" : step === "reset" ? "Valider" : "Se connecter"}</Button>
            {secondStep && (
              <Stack direction="row" justifyContent="space-between">
                <Button onClick={backToLogin}>Retour</Button>
                <Button onClick={() => { setError(""); setStep(step === "totp" ? "recovery" : "totp"); }}>
                  {step === "totp" ? "Code de secours" : "Code de l'application"}
                </Button>
              </Stack>
            )}
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}
