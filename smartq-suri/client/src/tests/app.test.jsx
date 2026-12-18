import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { SocketProvider } from '../context/SocketContext';
import { ToastProvider } from '../context/ToastContext';
import { api, setStoredTokens } from '../api/client';

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

function renderAt(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <SocketProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </SocketProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('SmartQ Hospital Frontend Routing & RBAC', () => {
  beforeEach(() => {
    setStoredTokens(null);
    vi.restoreAllMocks();
  });

  it('renders the hospital landing page', async () => {
    renderAt('/');
    expect(
      await screen.findByText(/Seamless OPD check-ins/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Find Hospital & Departments/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    renderAt('/customer');
    expect(await screen.findByText(/Sign in to SmartQ/i)).toBeInTheDocument();
  });

  it('prevents patient role from accessing /admin and redirects to /customer', async () => {
    setStoredTokens({ accessToken: 'fake-access', refreshToken: 'fake-refresh' });
    vi.spyOn(api, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: {
            data: {
              user: { _id: 'u1', name: 'Alex Customer', role: 'customer', patientId: 'PAT-2026-0001' },
            },
          },
        });
      }
      if (url === '/appointments') {
        return Promise.resolve({ data: { data: { appointments: [] } } });
      }
      if (url === '/queue/my') {
        return Promise.resolve({ data: { data: { entries: [] } } });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    renderAt('/admin');
    await waitFor(() => {
      expect(screen.getByText(/Patient Portal — Alex Customer/i)).toBeInTheDocument();
    });
  });
});
