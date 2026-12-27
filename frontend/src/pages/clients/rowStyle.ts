// Line of a search result
import { colors } from '../../app/theme';

export const rowStyle = {
  display: 'grid', gap: '4px 16px', alignItems: 'center', p: '12px 16px', minHeight: 44, color: 'inherit', textDecoration: 'none',
  '&:hover': { bgcolor: colors.page },
};
