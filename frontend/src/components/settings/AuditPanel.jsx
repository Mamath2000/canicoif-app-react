import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import MenuItem from "@mui/material/MenuItem";
import Pagination from "@mui/material/Pagination";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import axios from "../../utils/axios";
import { errorMessage } from "../../utils/errors";
import { AUDIT_ACTIONS, AUDIT_TYPES } from "../../data/audit";

const formatDate = (date) => new Date(date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Paris" });

export default function AuditPanel() {
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ entries: [], totalPages: 1 });
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    axios.get("/api/audit", { params: { page, type: type || undefined } }).then(
      (res) => { if (current) { setData(res.data); setError(""); } },
      (err) => { if (current) setError(errorMessage(err, "Le journal n'a pas été chargé.")); },
    );
    return () => { current = false; };
  }, [page, type]);

  return (
    <div>
      <h2>Journal</h2>
      <TextField select label="Type" size="small" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} sx={{ minWidth: 200 }} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
        <MenuItem value="">Toutes les actions</MenuItem>
        {Object.entries(AUDIT_TYPES).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
      </TextField>
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Compte</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Objet</TableCell>
              <TableCell>Adresse</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.entries.map((entry) => (
              <TableRow key={entry._id}>
                <TableCell>{formatDate(entry.at)}</TableCell>
                <TableCell>{entry.username}</TableCell>
                <TableCell>{AUDIT_ACTIONS[entry.action] || entry.action}</TableCell>
                <TableCell>{[entry.target, entry.fields?.length && `(${entry.fields.join(", ")})`].filter(Boolean).join(" ")}</TableCell>
                <TableCell>{entry.ip}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Pagination count={data.totalPages} page={page} onChange={(_, value) => setPage(value)} sx={{ mt: 1 }} />
    </div>
  );
}
