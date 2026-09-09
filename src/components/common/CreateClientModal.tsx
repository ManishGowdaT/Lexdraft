import React, { useState } from 'react';
import { X, Plus, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Client, Matter } from '../../types';
import { validatePhone, validateEmailSyntax, normalizePhone } from '../../utils/validation';
import { canInviteClients as canInviteClientsForUser } from '../../utils/permissions';

interface CreateClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (client: Client, matter: Matter) => void;
}

export const CreateClientModal: React.FC<CreateClientModalProps> = ({ isOpen, onClose, onCreated }) => {
  const { createClient, createMatter, clients, showToast, currentUser } = useApp();
  const canInviteClients = canInviteClientsForUser(currentUser);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [phoneError, setPhoneError] = useState('');

    if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setNameError('');
    setEmailError('');
    setPhoneError('');

    let hasError = false;

    if (!name.trim()) {
      setNameError('Client name is required');
      hasError = true;
    }

    if (!email.trim()) {
      setEmailError('Email address is required');
      hasError = true;
    } else if (!validateEmailSyntax(email)) {
      setEmailError('Invalid email format (e.g. user@example.com)');
      hasError = true;
    }

    if (!phone.trim()) {
      setPhoneError('Phone number is required');
      hasError = true;
    } else if (!validatePhone(phone)) {
      setPhoneError('Phone number must contain 7 to 15 digits');
      hasError = true;
    }

    if (hasError) return;

    // Check for duplicates locally
    const duplicate = clients.find(
      c =>
        c.name.toLowerCase() === name.trim().toLowerCase() ||
        c.contactEmail.toLowerCase() === email.trim().toLowerCase()
    );

    if (duplicate) {
      showToast('A client with this name or email already exists.', 'warning');
      return;
    }

    setIsSubmitting(true);
    if (!canInviteClients) {
      showToast('Client invitation is disabled for your account.', 'warning');
      return;
    }
    try {
      const normalizedPhone = normalizePhone(phone);
      const newClient = await createClient(name.trim(), email.trim(), normalizedPhone);

      if (newClient) {
        // Automatically create a default General Legal Retainer matter
        const mTitle = `${newClient.name} - General Legal Retainer`;
        const mCode = `MAT-${Date.now().toString().slice(-4)}`;
        const newMatter = await createMatter(newClient.id, mTitle, mCode);

        if (newMatter) {
          onCreated(newClient, newMatter);
          // Reset form values on success
          setName('');
          setEmail('');
          setPhone('');
          onClose();
        } else {
          showToast('Client created, but failed to create default matter.', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to create client.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-55 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden border border-slate-100 dark:border-slate-800">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Plus size={16} className="text-blue-500" />
            Create New Client
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Client Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Client Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={e => {
                setName(e.target.value);
                setNameError('');
              }}
              placeholder="e.g. Acme Corp or Jane Doe"
              className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                nameError
                  ? 'border-rose-500 focus:ring-rose-500'
                  : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
              }`}
            />
            {nameError && (
              <p className="text-[10px] text-rose-500 mt-1 flex items-center gap-1">
                <AlertCircle size={10} /> {nameError}
              </p>
            )}
          </div>

          {/* Email Address */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Contact Email Address *
            </label>
            <input
              type="text"
              value={email}
              onChange={e => {
                setEmail(e.target.value);
                setEmailError('');
              }}
              placeholder="e.g. client@example.com"
              className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                emailError
                  ? 'border-rose-500 focus:ring-rose-500'
                  : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
              }`}
            />
            {emailError && (
              <p className="text-[10px] text-rose-500 mt-1 flex items-center gap-1">
                <AlertCircle size={10} /> {emailError}
              </p>
            )}
          </div>

          {/* Phone Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Contact Phone Number *
            </label>
            <input
              type="text"
              value={phone}
              onChange={e => {
                setPhone(e.target.value);
                setPhoneError('');
              }}
              placeholder="e.g. +91 98765 43210"
              className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                phoneError
                  ? 'border-rose-500 focus:ring-rose-500'
                  : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
              }`}
            />
            {phoneError && (
              <p className="text-[10px] text-rose-500 mt-1 flex items-center gap-1">
                <AlertCircle size={10} /> {phoneError}
              </p>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting || !canInviteClients}
              className="px-4 py-2 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !canInviteClients}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-all shadow-lg shadow-blue-500/20 disabled:opacity-60 flex items-center gap-1.5"
            >
              {isSubmitting ? 'Creating...' : 'Create Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
