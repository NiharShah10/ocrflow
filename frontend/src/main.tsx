import React from 'react';
import ReactDOM from 'react-dom/client';

import {
  BrowserRouter
} from 'react-router-dom';

import App from './App';

// @ts-ignore AuthContext is implemented in a JavaScript module without declarations
import { AuthProvider } from './context/AuthContext';
// @ts-expect-error ErrorBoundary is implemented in JavaScript without an accompanying declaration file.
import ErrorBoundary from './components/ErrorBoundary';

import './index.css';

ReactDOM.createRoot(
  document.getElementById('root')!
).render(

  <React.StrictMode>

    <BrowserRouter>

      <AuthProvider>

        <ErrorBoundary>

          <App />

        </ErrorBoundary>

      </AuthProvider>

    </BrowserRouter>

  </React.StrictMode>

);