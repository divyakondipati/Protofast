import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Download, Mail, FileText } from 'lucide-react';
import { quotationNumberService } from '@/services/quotationNumberService';
import { generateQuotationPDF } from '@/components/PDFGenerator';

interface UploadedFile {
  id: string;
  file: File;
  printType: string;
  material: string;
  finish: string;
  quantity: number;
  volume: number;
  weight: number;
  estimatedCost: number;
}

interface ClientInfo {
  name: string;
  gstNumber: string;
  billingAddress: string;
  shippingAddress: string;
}

interface QuotationCharges {
  cgst: number;
  sgst: number;
  igst: number;
  packagingCharges: number;
  courierCharges: number;
}

interface QuotationData {
  files: UploadedFile[];
  clientInfo: ClientInfo;
  charges: QuotationCharges;
  totalCost: number;
  taxDetails: {
    subtotal: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalTax: number;
    grandTotal: number;
  };
}

interface QuotationGeneratorProps {
  quotationData: QuotationData;
}

const QuotationGenerator: React.FC<QuotationGeneratorProps> = ({ quotationData }) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [quotationNumber, setQuotationNumber] = useState('');
  const [currentDate, setCurrentDate] = useState(new Date());

  useEffect(() => {
    // Get next quotation number when component mounts
    const nextQuotationNumber = quotationNumberService.peekNextQuotationNumber();
    setQuotationNumber(nextQuotationNumber);
  }, []);

  const formatDate = (date: Date) => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}${month}${year}`;
  };

  const formatTime = (date: Date) => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
  };

  const manufacturingAccuracy = {
    fdm: "FDM: 300-400 microns or ±0.3 mm/100mm",
    sla: "SLA: 100-200 microns or ±0.2 mm/100mm",
    "sla-clear-raw": "SLA Clear (Raw): 100-200 microns or ±0.2 mm/100mm",
    "sla-clear-lacquer": "SLA Clear (Lacquer): 150-350 microns or ±0.35 mm/100mm",
    sls: "SLS: 150-250 microns or ±0.2 mm / 100mm",
    metal: "Metal: ±0.1 mm"
  };

  const bankDetails = {
    accountName: "Protoforgelabs Private Limited",
    accountNumber: "12345678910",
    ifscCode: "HDFC0000123",
    swiftCode: "HDFCIXXX",
    bankName: "HDFC BANK LTD",
    branchName: "BANGALORE - MAHADEVAPURA"
  };

  const generatePDF = async () => {
    setIsGenerating(true);
    try {
      // Update date/time to current moment
      const now = new Date();
      setCurrentDate(now);

      // Get the actual quotation number (this will increment the counter)
      const actualQuotationNumber = quotationNumberService.getNextQuotationNumber();
      setQuotationNumber(actualQuotationNumber);

      // Store quotation data
      quotationNumberService.generateQuotation(
        quotationData.clientInfo,
        quotationData.files,
        quotationData.charges
      );

      // Generate PDF using the new PDF generator
      await generateQuotationPDF(quotationData, actualQuotationNumber);

    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const generateQuotationHTML = () => {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Quotation ${quotationNumber}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; color: #333; }
        .header { text-align: center; border-bottom: 2px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; }
        .company-name { font-size: 28px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .quotation-title { font-size: 24px; margin-bottom: 20px; }
        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 30px; }
        .info-section { border: 1px solid #ddd; padding: 15px; border-radius: 5px; }
        .info-section h3 { margin-top: 0; color: #2563eb; border-bottom: 1px solid #eee; padding-bottom: 5px; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
        th { background-color: #f8f9fa; font-weight: bold; }
        .total-row { background-color: #f8f9fa; font-weight: bold; }
        .grand-total { background-color: #2563eb; color: white; font-size: 18px; }
        .notes { background-color: #f8f9fa; padding: 20px; margin: 20px 0; border-radius: 5px; }
        .terms { margin-top: 30px; }
        .signature-section { margin-top: 50px; display: grid; grid-template-columns: 1fr 1fr; gap: 50px; }
        .signature-box { border-top: 1px solid #333; padding-top: 10px; text-align: center; }
        @media print { body { margin: 0; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-name">PROTOFORGELABS PRIVATE LIMITED</div>
        <div class="quotation-title">QUOTATION</div>
        <div>
            <strong>Quotation No:</strong> ${quotationNumber} | 
            <strong>Date:</strong> ${formatDate(currentDate)} | 
            <strong>Time:</strong> ${formatTime(currentDate)}
        </div>
    </div>

    <div class="info-grid">
        <div class="info-section">
            <h3>Bill To:</h3>
            <strong>${quotationData.clientInfo.name}</strong><br>
            ${quotationData.clientInfo.gstNumber ? `GST: ${quotationData.clientInfo.gstNumber}<br>` : ''}
            ${quotationData.clientInfo.billingAddress.replace(/\n/g, '<br>')}
        </div>
        
        <div class="info-section">
            <h3>Ship To:</h3>
            ${quotationData.clientInfo.shippingAddress ? 
              quotationData.clientInfo.shippingAddress.replace(/\n/g, '<br>') : 
              quotationData.clientInfo.billingAddress.replace(/\n/g, '<br>')
            }
        </div>
    </div>

    <table>
        <thead>
            <tr>
                <th>S.No</th>
                <th>Item Description</th>
                <th>Print Type</th>
                <th>Material</th>
                <th>Finish</th>
                <th>Qty</th>
                <th>Volume (cm³)</th>
                <th>Weight (g)</th>
                <th>Rate (₹)</th>
                <th>Amount (₹)</th>
            </tr>
        </thead>
        <tbody>
            ${quotationData.files.map((file, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td>${file.file.name}</td>
                    <td>${file.printType.toUpperCase()}</td>
                    <td>${file.material}</td>
                    <td>${file.finish}</td>
                    <td>${file.quantity}</td>
                    <td>${file.volume.toFixed(2)}</td>
                    <td>${file.weight.toFixed(2)}</td>
                    <td>₹${(file.estimatedCost / file.quantity).toLocaleString('en-IN')}</td>
                    <td>₹${file.estimatedCost.toLocaleString('en-IN')}</td>
                </tr>
            `).join('')}
            <tr class="total-row">
                <td colspan="9"><strong>Subtotal</strong></td>
                <td><strong>₹${quotationData.taxDetails.subtotal.toLocaleString('en-IN')}</strong></td>
            </tr>
            ${quotationData.charges.igst > 0 ? `
                <tr>
                    <td colspan="9">IGST (${quotationData.charges.igst}%)</td>
                    <td>₹${quotationData.taxDetails.igstAmount.toLocaleString('en-IN')}</td>
                </tr>
            ` : `
                <tr>
                    <td colspan="9">CGST (${quotationData.charges.cgst}%)</td>
                    <td>₹${quotationData.taxDetails.cgstAmount.toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                    <td colspan="9">SGST (${quotationData.charges.sgst}%)</td>
                    <td>₹${quotationData.taxDetails.sgstAmount.toLocaleString('en-IN')}</td>
                </tr>
            `}
            <tr>
                <td colspan="9">Packaging Charges</td>
                <td>₹${quotationData.charges.packagingCharges.toLocaleString('en-IN')}</td>
            </tr>
            <tr>
                <td colspan="9">Courier Charges</td>
                <td>₹${quotationData.charges.courierCharges.toLocaleString('en-IN')}</td>
            </tr>
            <tr class="grand-total">
                <td colspan="9"><strong>GRAND TOTAL</strong></td>
                <td><strong>��${quotationData.taxDetails.grandTotal.toLocaleString('en-IN')}</strong></td>
            </tr>
        </tbody>
    </table>

    <div class="notes">
        <h3>Manufacturing Accuracy (Default until stated otherwise):</h3>
        <ul>
            ${Object.values(manufacturingAccuracy).map(accuracy => `<li>${accuracy}</li>`).join('')}
        </ul>
    </div>

    <div class="terms">
        <h3>Terms & Conditions:</h3>
        <p><strong>Payment Terms:</strong> 100% Advance</p>
        
        <h3>Bank Transfer Details:</h3>
        <table style="width: 60%;">
            <tr><td><strong>Account Name:</strong></td><td>${bankDetails.accountName}</td></tr>
            <tr><td><strong>A/c No:</strong></td><td>${bankDetails.accountNumber}</td></tr>
            <tr><td><strong>IFSC Code:</strong></td><td>${bankDetails.ifscCode}</td></tr>
            <tr><td><strong>Swift Code:</strong></td><td>${bankDetails.swiftCode}</td></tr>
            <tr><td><strong>Bank Name:</strong></td><td>${bankDetails.bankName}</td></tr>
            <tr><td><strong>Branch Name:</strong></td><td>${bankDetails.branchName}</td></tr>
        </table>
    </div>

    <div class="signature-section">
        <div class="signature-box">
            Customer Signature
        </div>
        <div class="signature-box">
            Authorized Signatory<br>
            <strong>Protoforgelabs Pvt. Ltd.</strong>
        </div>
    </div>
</body>
</html>
    `;
  };

  const sendEmail = async () => {
    try {
      // Update date/time to current moment
      const now = new Date();
      setCurrentDate(now);

      // Get the actual quotation number (this will increment the counter)
      const actualQuotationNumber = quotationNumberService.getNextQuotationNumber();
      setQuotationNumber(actualQuotationNumber);

      // Store quotation data
      const quotationRecord = quotationNumberService.generateQuotation(
        quotationData.clientInfo,
        quotationData.files,
        quotationData.charges
      );

      // Prepare email data
      const emailData = {
        to: quotationData.clientInfo.name,
        subject: `Quotation ${actualQuotationNumber} - 3D Printing Services`,
        quotationNumber: actualQuotationNumber,
        clientInfo: quotationData.clientInfo,
        files: quotationData.files,
        charges: quotationData.charges,
        grandTotal: quotationData.taxDetails.grandTotal
      };

      // For now, show a detailed message with email content
      const emailContent = `
Email Details:
To: ${quotationData.clientInfo.name}
Subject: Quotation ${actualQuotationNumber} - 3D Printing Services

Dear ${quotationData.clientInfo.name},

Thank you for your interest in our 3D printing services. Please find your quotation details below:

Quotation Number: ${actualQuotationNumber}
Date: ${formatDate(now)}
Time: ${formatTime(now)}

Items Summary:
${quotationData.files.map(file => `- ${file.file.name} (Qty: ${file.quantity}) - ₹${file.estimatedCost.toLocaleString('en-IN')}`).join('\n')}

Grand Total: ₹${quotationData.taxDetails.grandTotal.toLocaleString('en-IN')}

Please contact us if you have any questions.

Best regards,
Protoforgelabs Private Limited
      `;

      // Show email preview
      if (confirm(`Email content prepared. Would you like to copy the email content to clipboard?\n\n${emailContent.substring(0, 200)}...`)) {
        navigator.clipboard.writeText(emailContent);
        alert('Email content copied to clipboard! You can now paste it into your email client.');
      }

      // In a real implementation, you would send this to a backend API:
      /*
      const response = await fetch('/api/send-quotation-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(emailData)
      });

      if (response.ok) {
        alert('Quotation sent successfully via email!');
      } else {
        throw new Error('Failed to send email');
      }
      */

    } catch (error) {
      console.error('Error sending email:', error);
      alert('Error preparing email. Please try again.');
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="bg-blue-600 hover:bg-blue-700">
          <FileText className="mr-2 h-4 w-4" />
          Preview Quotation
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Quotation Preview - {quotationNumber}</DialogTitle>
        </DialogHeader>
        
        {/* Quotation Preview */}
        <div className="border rounded-lg p-6 bg-white" style={{ minHeight: '600px' }}>
          <div className="text-center border-b-2 border-blue-600 pb-4 mb-6">
            <h1 className="text-2xl font-bold text-blue-600 mb-2">PROTOFORGELABS PRIVATE LIMITED</h1>
            <h2 className="text-xl mb-4">QUOTATION</h2>
            <div className="text-sm">
              <strong>Quotation No:</strong> {quotationNumber} | 
              <strong> Date:</strong> {formatDate(currentDate)} | 
              <strong> Time:</strong> {formatTime(currentDate)}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div className="border rounded p-4">
              <h3 className="font-semibold text-blue-600 border-b pb-2 mb-2">Bill To:</h3>
              <div className="space-y-1">
                <div className="font-semibold">{quotationData.clientInfo.name}</div>
                {quotationData.clientInfo.gstNumber && (
                  <div>GST: {quotationData.clientInfo.gstNumber}</div>
                )}
                <div className="whitespace-pre-line">{quotationData.clientInfo.billingAddress}</div>
              </div>
            </div>
            
            <div className="border rounded p-4">
              <h3 className="font-semibold text-blue-600 border-b pb-2 mb-2">Ship To:</h3>
              <div className="whitespace-pre-line">
                {quotationData.clientInfo.shippingAddress || quotationData.clientInfo.billingAddress}
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="mb-6">
            <table className="w-full border-collapse border border-gray-300 text-sm">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-2">S.No</th>
                  <th className="border border-gray-300 p-2">Item</th>
                  <th className="border border-gray-300 p-2">Type</th>
                  <th className="border border-gray-300 p-2">Material</th>
                  <th className="border border-gray-300 p-2">Qty</th>
                  <th className="border border-gray-300 p-2">Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {quotationData.files.map((file, index) => (
                  <tr key={file.id}>
                    <td className="border border-gray-300 p-2 text-center">{index + 1}</td>
                    <td className="border border-gray-300 p-2">{file.file.name}</td>
                    <td className="border border-gray-300 p-2">{file.printType.toUpperCase()}</td>
                    <td className="border border-gray-300 p-2">{file.material}</td>
                    <td className="border border-gray-300 p-2 text-center">{file.quantity}</td>
                    <td className="border border-gray-300 p-2 text-right">₹{file.estimatedCost.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
                <tr className="bg-gray-100 font-semibold">
                  <td colSpan={5} className="border border-gray-300 p-2 text-right">Grand Total:</td>
                  <td className="border border-gray-300 p-2 text-right">₹{quotationData.taxDetails.grandTotal.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center space-x-4 mt-4">
          <Button 
            onClick={generatePDF}
            disabled={isGenerating}
            className="bg-green-600 hover:bg-green-700"
          >
            <Download className="mr-2 h-4 w-4" />
            {isGenerating ? 'Generating...' : 'Download PDF'}
          </Button>
          <Button 
            onClick={sendEmail}
            variant="outline"
          >
            <Mail className="mr-2 h-4 w-4" />
            Email Quotation
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default QuotationGenerator;
