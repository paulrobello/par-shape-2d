/**
 * Theme definitions for the editor UI
 */

export interface EditorTheme {
  // Background colors
  background: {
    primary: string;
    secondary: string;
    tertiary: string;
  };
  // Text colors
  text: {
    primary: string;
    secondary: string;
    muted: string;
    disabled: string;
  };
  // Border colors
  border: {
    primary: string;
    secondary: string;
  };
  // Button colors
  button: {
    background: string;
    backgroundHover: string;
    backgroundActive: string;
    backgroundDisabled: string;
    text: string;
    textDisabled: string;
    border: string;
  };
  // Input colors
  input: {
    background: string;
    border: string;
    borderFocus: string;
    text: string;
    placeholder: string;
  };
  // Status colors
  status: {
    success: string;
    warning: string;
    error: string;
    info: string;
  };
  // Canvas colors
  canvas: {
    background: string;
    shape: string;
    screw: string;
    indicator: string;
  };
}

export const lightTheme: EditorTheme = {
  background: {
    primary: '#ffffff',
    secondary: '#f5f5f5',
    tertiary: '#f8f9fa',
  },
  text: {
    primary: '#13273d',
    secondary: '#495057',
    muted: '#6c757d',
    disabled: '#adb5bd',
  },
  border: {
    primary: '#e0e0e0',
    secondary: '#cedae6',
  },
  button: {
    background: '#ffffff',
    backgroundHover: '#f8f9fa',
    backgroundActive: '#007bff',
    backgroundDisabled: '#f8f9fa',
    text: '#13273d',
    textDisabled: '#6c757d',
    border: '#cedae6',
  },
  input: {
    background: '#ffffff',
    border: '#cedae6',
    borderFocus: '#007bff',
    text: '#13273d',
    placeholder: '#6c757d',
  },
  status: {
    success: '#28a745',
    warning: '#ffc107',
    error: '#dc3545',
    info: '#007bff',
  },
  canvas: {
    background: '#112034',
    shape: '#007bff',
    screw: '#dc3545',
    indicator: '#6c757d',
  },
};

export const darkTheme: EditorTheme = {
  background: {
    primary: '#152438',
    secondary: '#0d1b2c',
    tertiary: '#223a55',
  },
  text: {
    primary: '#ffffff',
    secondary: '#e0e0e0',
    muted: '#a0a0a0',
    disabled: '#606060',
  },
  border: {
    primary: '#404040',
    secondary: '#344a62',
  },
  button: {
    background: '#0d1b2c',
    backgroundHover: '#223a55',
    backgroundActive: '#64e5c5',
    backgroundDisabled: '#223a55',
    text: '#ffffff',
    textDisabled: '#a0a0a0',
    border: '#344a62',
  },
  input: {
    background: '#0d1b2c',
    border: '#344a62',
    borderFocus: '#64e5c5',
    text: '#ffffff',
    placeholder: '#a0a0a0',
  },
  status: {
    success: '#198754',
    warning: '#fd7e14',
    error: '#dc3545',
    info: '#64e5c5',
  },
  canvas: {
    background: '#112034',
    shape: '#64e5c5',
    screw: '#dc3545',
    indicator: '#a0a0a0',
  },
};

/**
 * Get theme based on dark mode preference
 */
export const getTheme = (isDarkMode: boolean): EditorTheme => {
  return isDarkMode ? darkTheme : lightTheme;
};