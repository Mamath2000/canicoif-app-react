import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import SecurityPanel from "./SecurityPanel";

export default function SecurityDialog({ onClose }) {
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Sécurité du compte</DialogTitle>
      <DialogContent><SecurityPanel /></DialogContent>
      <DialogActions><Button onClick={onClose} variant="contained">Fermer</Button></DialogActions>
    </Dialog>
  );
}
