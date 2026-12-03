import React, { useState, useEffect } from 'react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { MessageCircle, Send } from 'lucide-react';
import { WhatsAppService } from '../services/whatsappService';
import { apiClient } from '../api/client';
import toast from 'react-hot-toast';

interface WhatsAppShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  receiptData: any;
}

export const WhatsAppShareModal: React.FC<WhatsAppShareModalProps> = ({ isOpen, onClose, receiptData }) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [messageText, setMessageText] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (isOpen && receiptData) {
      setPhoneNumber(receiptData.customer?.phone || '');
      setMessageText(WhatsAppService.generateMessage(receiptData));
      setError('');
    }
  }, [isOpen, receiptData]);

  if (!receiptData) return null;

  const handleSendWhatsApp = async () => {
    if (!phoneNumber.trim()) {
      setError('Customer phone number is required');
      return;
    }
    if (!WhatsAppService.isValidPhoneNumber(phoneNumber)) {
      setError('Enter a valid Sri Lankan / international mobile number (e.g. 0771234567)');
      return;
    }

    setIsSending(true);
    try {
      const res = await apiClient.post('/whatsapp/receipt', {
        orderId: receiptData.id || receiptData.orderNumber,
        phoneNumber,
        customMessage: messageText,
      });

      if (res.data?.sentViaCloudApi) {
        toast.success('Receipt sent automatically via WhatsApp Cloud API!');
        onClose();
        return;
      }

      if (receiptData.imageBlob) {
        try {
          const textBlob = new Blob([messageText], { type: 'text/plain' });
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': receiptData.imageBlob, 'text/plain': textBlob }),
          ]);
        } catch {}
      }

      const link = res.data?.shareLink || WhatsAppService.getWhatsAppDeepLink(phoneNumber, messageText);
      const win = window.open(link, '_blank', 'noopener,noreferrer');
      if (win) {
        toast.success('WhatsApp opened with itemized receipt!');
        onClose();
      } else {
        toast.error('Pop-up blocked. Please allow pop-ups to open WhatsApp.');
      }
    } catch (err: any) {
      const link = WhatsAppService.getWhatsAppDeepLink(phoneNumber, messageText);
      window.open(link, '_blank', 'noopener,noreferrer');
      toast.success('Opening WhatsApp...');
      onClose();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Send Bill on WhatsApp" maxWidth="md">
      <div className="space-y-4">
        <Input
          label="Customer WhatsApp Number"
          placeholder="077 123 4567 or +94 77 123 4567"
          value={phoneNumber}
          onChange={(e) => {
            setPhoneNumber(e.target.value);
            setError('');
          }}
          error={error}
          autoFocus
        />

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Receipt Message Preview
          </label>
          <textarea
            rows={9}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-800 outline-none focus:border-emerald-600 focus:bg-white"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="success" onClick={handleSendWhatsApp} isLoading={isSending}>
            <MessageCircle size={16} />
            <span>Send via WhatsApp</span>
            <Send size={14} />
          </Button>
        </div>
      </div>
    </Modal>
  );
};
