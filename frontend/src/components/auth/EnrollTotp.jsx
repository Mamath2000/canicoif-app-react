import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import axios from "../../utils/axios";
import { errorMessage } from "../../utils/errors";
import RecoveryCodes from "./RecoveryCodes";

// Enabling of the 2FA: QR code, first code, then recovery codes.
// enrolment: { secret, qrCode } returned by /api/account/totp/setup
export default function EnrollTotp({ enrolment, onDone }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await axios.post("/api/account/totp/enable", { code });
      setRecoveryCodes(data.recoveryCodes);
    } catch (err) {
      setError(errorMessage(err, "La double authentification n'est pas activée."));
    } finally {
      setSaving(false);
    }
  };

  if (recoveryCodes) return <RecoveryCodes codes={recoveryCodes} onDone={onDone} />;

  return (
    <Stack component="form" onSubmit={handleSubmit} spacing={2}>
      <Typography>Scanner ce QR code avec une application d'authentification (Google Authenticator, Aegis, Bitwarden…).</Typography>
      <img src={enrolment.qrCode} alt="QR code d'activation" width={200} height={200} style={{ alignSelf: "center" }} />
      <Typography variant="body2" sx={{ wordBreak: "break-all" }}>
        Sans appareil photo, saisir cette clé : <strong>{enrolment.secret}</strong>
      </Typography>
      <TextField
        label="Code à 6 chiffres"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "one-time-code", maxLength: 7 } }}
        required
        autoFocus
      />
      {error && <Alert severity="error">{error}</Alert>}
      <Button type="submit" variant="contained" disabled={saving}>Activer</Button>
    </Stack>
  );
}
