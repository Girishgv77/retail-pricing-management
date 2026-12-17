import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { store } from './store';
import App from './App';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#2457a6', dark: '#173d78', light: '#eaf1ff' },
    secondary: { main: '#18845b' },
    background: { default: '#f4f7fc', paper: '#ffffff' },
    text: { primary: '#182538', secondary: '#64748b' },
    success: { main: '#18845b' },
    warning: { main: '#b96b12' },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    button: { textTransform: 'none', fontWeight: 700 },
    h4: { fontSize: '1.9rem', letterSpacing: '-.025em' },
    h5: { letterSpacing: '-.02em' },
  },
  components: {
    MuiCard: { styleOverrides: { root: { border: '1px solid #dbe3ee', boxShadow: '0 3px 14px rgba(20,43,74,.045)' } } },
    MuiPaper: { styleOverrides: { rounded: { borderRadius: 14 } } },
    MuiButton: { styleOverrides: { root: { borderRadius: 9, paddingInline: 16, minHeight: 40 } } },
    MuiTextField: { defaultProps: { size: 'medium' } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 10 } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none' } } },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <App />
      </ThemeProvider>
    </Provider>
  </React.StrictMode>,
);
