import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import VisitorForm from './VisitorForm.jsx';
import { ApiError } from '../services/apiClient.js';
import { createVisitor, getPurposes, searchHosts, updateVisitor } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  createVisitor: vi.fn(),
  updateVisitor: vi.fn(),
  getPurposes: vi.fn(),
  searchHosts: vi.fn(),
}));

const visitor = {
  id: 1,
  visitorName: 'Jane Doe',
  companyName: 'Contoso Ltd',
  mobileNumber: '+919876543210',
  email: 'jane@contoso.com',
  visitDateTimeUtc: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
  hostId: 3,
  hostName: 'Alice Host',
  purposeId: 2,
  purposeName: 'Meeting',
  remarks: null,
  status: 'Scheduled',
};

function ListPage() {
  const location = useLocation();
  return <p>List page: {location.state?.message}</p>;
}

function renderForm() {
  return render(
    <MemoryRouter initialEntries={['/visitors/1/edit']}>
      <Routes>
        <Route path="/visitors/:id/edit" element={<VisitorForm mode="edit" visitor={visitor} />} />
        <Route path="/visitors" element={<ListPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('VisitorForm submit', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getPurposes.mockResolvedValue([{ id: 2, name: 'Meeting' }]);
    searchHosts.mockResolvedValue([]);
  });

  it('cannot trigger two concurrent saves', async () => {
    let resolveSave;
    updateVisitor.mockReturnValue(new Promise((resolve) => { resolveSave = resolve; }));
    renderForm();

    const submit = screen.getByRole('button', { name: 'Submit' });
    fireEvent.click(submit);
    fireEvent.click(submit);
    fireEvent.click(submit);

    expect(updateVisitor).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();

    resolveSave({ ...visitor });
    expect(await screen.findByText(/Visitor record saved successfully\./)).toBeInTheDocument();
    expect(updateVisitor).toHaveBeenCalledTimes(1);
    expect(createVisitor).not.toHaveBeenCalled();
  });

  it('shows the failure message with the reference and reuses the correlation id on retry', async () => {
    updateVisitor
      .mockRejectedValueOnce(
        new ApiError({ status: 500, code: 'unexpected_error', message: 'x', correlationId: 'abc123' })
      )
      .mockReturnValue(new Promise(() => {}));
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(
      await screen.findByText('Unable to save the visitor record. Please try again. Reference: abc123.')
    ).toBeInTheDocument();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(updateVisitor).toHaveBeenCalledTimes(2);
    expect(updateVisitor.mock.calls[1][2].correlationId).toBe(updateVisitor.mock.calls[0][2].correlationId);
  });
});
