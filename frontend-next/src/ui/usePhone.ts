import useMediaQuery from '@mui/material/useMediaQuery';
import { PHONE_QUERY } from '../app/theme';

export const usePhone = () => useMediaQuery(PHONE_QUERY, { noSsr: true });
