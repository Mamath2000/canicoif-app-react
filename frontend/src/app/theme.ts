import { createTheme } from '@mui/material/styles';

const TEXT_FONT = "'Figtree Variable', 'Segoe UI', system-ui, sans-serif";
// Same drawing of the letters at every size, as on the mockups
const TITLE = { fontFamily: `'Bricolage Grotesque Variable', ${TEXT_FONT}`, fontVariationSettings: "'opsz' 14", fontWeight: 600 };

// Colours of the mockups that have no role in the MUI palette
export const colors = {
  dark: '#28281C',
  darkActive: '#45453A',
  darkText: '#D6D6CA',
  darkMuted: '#B4B4A6',
  accentOnDark: '#F08AD3',
  page: '#F5F5F1',
  text: '#1F1F18',
  muted: '#5F5F55',
  field: '#CFCFC5',
  line: '#E2E2DA',
  neutral: '#ECECE6',
  segment: '#E9E9E2',
  primary: '#A8107F',
  focus: '#E07CC4',
  success: '#1E6B3C',
  error: '#A32018',
};

// Below this width: phone layout
export const PHONE_QUERY = '(max-width:899.95px)';

export const theme = createTheme({
  palette: {
    primary: { main: colors.primary, dark: '#7A0A5C', contrastText: '#fff' },
    success: { main: colors.success },
    error: { main: colors.error },
    text: { primary: colors.text, secondary: colors.muted },
    divider: colors.line,
    background: { default: colors.page, paper: '#fff' },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: TEXT_FONT,
    fontSize: 14,
    body1: { fontSize: 14, lineHeight: 1.4 },
    body2: { fontSize: 13, lineHeight: 1.4 },
    h1: { ...TITLE, fontSize: 24, lineHeight: 1.2 },
    h2: { ...TITLE, fontSize: 18, lineHeight: 1.3 },
    h3: { fontSize: 14, fontWeight: 700, lineHeight: 1.4 },
    button: { textTransform: 'none', fontWeight: 600, fontSize: 14 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        'html, body, #root': { height: '100%' },
        ':focus-visible': { outline: `3px solid ${colors.focus} !important`, outlineOffset: '2px' },
        a: { color: colors.primary },
      },
    },
    MuiButtonBase: { defaultProps: { disableRipple: true }, styleOverrides: { root: { fontFamily: TEXT_FONT } } },
    MuiButton: {
      defaultProps: { disableElevation: true, variant: 'outlined', color: 'inherit' },
      styleOverrides: {
        root: { minHeight: 44, padding: '0 16px', whiteSpace: 'nowrap', gap: 8 },
        outlined: { borderColor: colors.field, backgroundColor: '#fff', '&:hover': { backgroundColor: colors.page, borderColor: colors.muted } },
      },
    },
    MuiIconButton: { styleOverrides: { root: { width: 44, height: 44, borderRadius: 8, color: 'inherit' } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: '#fff', fontSize: 15, fontWeight: 500, minHeight: 44,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: colors.field },
          '&:hover:not(.Mui-focused):not(.Mui-error) .MuiOutlinedInput-notchedOutline': { borderColor: colors.muted },
          // The outline of the whole field shows the focus
          '& :focus-visible': { outline: 'none !important' },
          '&.Mui-focused': { outline: `3px solid ${colors.focus}`, outlineOffset: 2 },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 1 },
        },
        input: { padding: '0 12px', height: 42, boxSizing: 'border-box' },
        multiline: { padding: '11px 12px', '& textarea': { padding: 0, height: 'auto' } },
      },
    },
    MuiDialogTitle: { styleOverrides: { root: { ...TITLE, fontSize: 20, padding: '20px 24px 12px' } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '12px 24px 20px' } } },
    MuiTableCell: {
      styleOverrides: {
        root: { padding: '6px 10px', borderColor: colors.line, fontSize: 14, height: 56 },
        head: { fontSize: 12, fontWeight: 600, color: colors.muted, borderColor: colors.field, height: 38 },
      },
    },
    MuiAlert: { styleOverrides: { root: { fontWeight: 500 } } },
  },
});
