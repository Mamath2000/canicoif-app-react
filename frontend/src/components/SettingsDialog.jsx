import { useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Divider from '@mui/material/Divider';
import Button from '@mui/material/Button';
import UserManagement from './settings/UserManagement';
import AppSettings from './settings/AppSettings';
import AuditPanel from './settings/AuditPanel';

export default function SettingsDialog({ open, onClose }) {
  const [selected, setSelected] = useState('users');

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>Paramètres</DialogTitle>
      <DialogContent style={{ display: 'flex', minHeight: 400, padding: 0 }}>
        <div style={{ width: 260, borderRight: '1px solid #eee', background: '#fafafa', paddingTop: 16 }}>
          <List>
            <ListItem disablePadding>
              <ListItemButton selected={selected === 'users'} onClick={() => setSelected('users')}>
                <ListItemText primary="Gestion des utilisateurs" />
              </ListItemButton>
            </ListItem>
            <ListItem disablePadding>
              <ListItemButton selected={selected === 'settings'} onClick={() => setSelected('settings')}>
                <ListItemText primary="Paramètres" />
              </ListItemButton>
            </ListItem>
            <ListItem disablePadding>
              <ListItemButton selected={selected === 'audit'} onClick={() => setSelected('audit')}>
                <ListItemText primary="Journal" />
              </ListItemButton>
            </ListItem>
          </List>
        </div>
        <div style={{ flex: 1, padding: 24 }}>
          {selected === 'users' && <UserManagement />}
          {selected === 'settings' && <AppSettings />}
          {selected === 'audit' && <AuditPanel />}
        </div>
      </DialogContent>
      <DialogActions style={{ padding: '16px' }}>
        <Button onClick={onClose} variant="contained" color="primary">
          Fermer
        </Button>
      </DialogActions>
    </Dialog>
  );
}
