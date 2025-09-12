import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { VolumeCalculationResponse } from "@shared/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { LogOut, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import QuotationGenerator from "@/components/QuotationGenerator";
import FileUploadArea from "@/components/FileUploadArea";
import FileTable from "@/components/FileTable";
import ClientInfoForm from "@/components/ClientInfoForm";
import QuotationSummary from "@/components/QuotationSummary";

interface UploadedFile {
  id: string;
  file: File;
  thumbnail: string;
  previewPath?: string;
  fileType?: 'stl' | 'gltf' | 'unsupported';
  printType: string;
  material: string;
  finish: string;
  quantity: number;
  volume: number; // in cubic cm
  weight: number; // in grams
  volumeMethod: 'calculated' | 'estimated';
  estimatedCost: number;
  isCalculatingVolume?: boolean;
}

interface ClientInfo {
  name: string;
  email: string;
  phone: string;
  gstNumber: string;
  billingAddress: string;
  shippingAddress: string;
  sameAsbilling: boolean;
}

interface QuotationCharges {
  cgst: number; // percentage
  sgst: number; // percentage
  igst: number; // percentage
  packagingCharges: number; // fixed amount
  courierCharges: number; // fixed amount
}

const PRINT_TYPES = [
  { value: "fdm", label: "FDM" },
  { value: "sla", label: "SLA" },
  { value: "metal", label: "Metal" },
] as const;

const MATERIALS = {
  fdm: [
    { value: "pla", label: "PLA", density: 1.24, pricePerGram: 8 },
    { value: "abs", label: "ABS", density: 1.175, pricePerGram: 12 },
    { value: "petg", label: "PETG", density: 1.27, pricePerGram: 15 },
  ],
  sla: [
    { value: "abs_alike", label: "ABS Alike", density: 1.1, pricePerGram: 12 },
    { value: "clear_transparent", label: "Clear Transparent", density: 1.05, pricePerGram: 12 },
    { value: "black_8k_brittle", label: "Black 8K Brittle", density: 1.15, pricePerGram: 12 },
  ],
  metal: [
    { value: "stainless_steel", label: "Stainless Steel", density: 7.9, pricePerGram: 180 },
    { value: "aluminum", label: "Aluminum", density: 2.7, pricePerGram: 120 },
    { value: "titanium", label: "Titanium", density: 4.5, pricePerGram: 850 },
  ],
} as const;

const FINISHES = [
  { value: "standard", label: "Standard", priceMultiplier: 1.0 },
  { value: "smooth", label: "Smooth", priceMultiplier: 1.3 },
  { value: "painted", label: "Painted", priceMultiplier: 1.8 },
] as const;

export default function Index() {
  const { user, isAuthenticated, signOut } = useAuth();
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [clientInfo, setClientInfo] = useState<ClientInfo>({
    name: "",
    email: "",
    phone: "",
    gstNumber: "",
    billingAddress: "",
    shippingAddress: "",
    sameAsbilling: true,
  });

  const [quotationCharges, setQuotationCharges] = useState<QuotationCharges>({
    cgst: 9,
    sgst: 9,
    igst: 0,
    packagingCharges: 50,
    courierCharges: 100,
  });

  const generateThumbnail = async (file: File): Promise<string> => {
    return new Promise((resolve) => {
      try {
        const fileExtension = file.name.split('.').pop()?.toLowerCase() || '';
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');
          return;
        }
        canvas.width = 200;
        canvas.height = 200;
        const gradient = ctx.createRadialGradient(100, 100, 0, 100, 100, 100);
        gradient.addColorStop(0, "#ffffff");
        gradient.addColorStop(1, "#f8fafc");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 200, 200);
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, 200, 200);
        const centerX = 100;
        const centerY = 90;
        let primaryColor = "#2563eb";
        let secondaryColor = "#1d4ed8";
        let shadowColor = "#94a3b8";
        let fileTypeLabel = "";
        switch (fileExtension) {
          case 'stl': primaryColor = "#059669"; secondaryColor = "#047857"; shadowColor = "#6b7280"; fileTypeLabel = "STL"; break;
          case 'step':
          case 'stp': primaryColor = "#dc2626"; secondaryColor = "#b91c1c"; shadowColor = "#6b7280"; fileTypeLabel = "STEP"; break;
          case 'iges':
          case 'igs': primaryColor = "#7c3aed"; secondaryColor = "#6d28d9"; shadowColor = "#6b7280"; fileTypeLabel = "IGES"; break;
          case 'sldprt': primaryColor = "#ea580c"; secondaryColor = "#c2410c"; shadowColor = "#6b7280"; fileTypeLabel = "SLDPRT"; break;
          case 'obj': primaryColor = "#0891b2"; secondaryColor = "#0e7490"; shadowColor = "#6b7280"; fileTypeLabel = "OBJ"; break;
          default: fileTypeLabel = fileExtension.toUpperCase();
        }
        const size = 45;
        ctx.fillStyle = shadowColor; ctx.globalAlpha = 0.3; ctx.fillRect(centerX - size + 8, centerY + 8, size * 2, size); ctx.globalAlpha = 1;
        ctx.fillStyle = shadowColor; ctx.fillRect(centerX - size + 15, centerY - 15, size * 1.5, size);
        ctx.fillStyle = secondaryColor; ctx.beginPath(); ctx.moveTo(centerX - size, centerY); ctx.lineTo(centerX - size + 15, centerY - 15); ctx.lineTo(centerX - size + 15, centerY - 15 + size); ctx.lineTo(centerX - size, centerY + size); ctx.closePath(); ctx.fill();
        ctx.fillStyle = primaryColor; ctx.fillRect(centerX - size, centerY, size * 1.5, size);
        ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.moveTo(centerX - size, centerY); ctx.lineTo(centerX - size + 15, centerY - 15); ctx.lineTo(centerX - size + 15 + size * 1.5, centerY - 15); ctx.lineTo(centerX - size + size * 1.5, centerY); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.globalAlpha = 0.7;
        for (let i = 1; i < 3; i++) { const x = centerX - size + (size * 1.5 * i / 3); ctx.beginPath(); ctx.moveTo(x, centerY); ctx.lineTo(x, centerY + size); ctx.stroke(); }
        for (let i = 1; i < 3; i++) { const y = centerY + (size * i / 3); ctx.beginPath(); ctx.moveTo(centerX - size, y); ctx.lineTo(centerX - size + size * 1.5, y); ctx.stroke(); }
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#374151"; ctx.font = "bold 14px 'Segoe UI', sans-serif"; ctx.textAlign = "center"; ctx.fillText(fileTypeLabel, centerX, centerY + size + 25);
        const fileSizeMB = (file.size / 1024 / 1024).toFixed(1);
        ctx.fillStyle = "#6b7280"; ctx.font = "10px 'Segoe UI', sans-serif"; ctx.fillText(`${fileSizeMB} MB`, centerX, centerY + size + 40);
        ctx.fillStyle = primaryColor; ctx.font = "bold 12px 'Segoe UI', sans-serif"; ctx.textAlign = "left"; ctx.fillText("3D", 10, 20);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');
      }
    });
  };

  const calculateVolumeFromAPI = async (file: File): Promise<{volume: number, method: 'calculated' | 'estimated'}> => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/calculate-volume', { method: 'POST', body: formData });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data: VolumeCalculationResponse = await response.json();
      if (!data.success) throw new Error(data.message || 'Volume calculation failed');
      const volumeInCm3 = data.volume / 1000;
      return { volume: Math.round(volumeInCm3 * 100) / 100, method: data.method };
    } catch {
      const estimatedVolumeInCm3 = (file.size / 1024) * 0.045;
      return { volume: Math.round(estimatedVolumeInCm3 * 100) / 100, method: 'estimated' };
    }
  };

  const calculateWeight = (volume: number, printType: string, material: string): number => {
    const materialData = MATERIALS[printType as keyof typeof MATERIALS]?.find((m) => m.value === material);
    const density = materialData?.density ?? 1.175;
    return Math.round(volume * density * 100) / 100;
  };

  const calculateEstimatedCost = (
    volume: number,
    weight: number,
    printType: string,
    material: string,
    finish: string,
    quantity: number,
  ): number => {
    const materialData = MATERIALS[printType as keyof typeof MATERIALS]?.find((m) => m.value === material);
    const pricePerGram = materialData?.pricePerGram ?? 12;
    const materialCost = weight * pricePerGram;
    const finishMultiplier = FINISHES.find((f) => f.value === finish)?.priceMultiplier ?? 1;
    const calculatedPrice = materialCost * finishMultiplier * quantity;
    const minimumPriceSettings = localStorage.getItem('minimumPriceSettings');
    const settings = minimumPriceSettings ? JSON.parse(minimumPriceSettings) : { enabled: true, amount: 200 };
    return Math.round(settings.enabled ? Math.max(calculatedPrice, settings.amount) : calculatedPrice);
  };

  const handleFileUpload = async (files: FileList) => {
    const newFiles: UploadedFile[] = [];
    for (const file of Array.from(files)) {
      const allowedTypes = [".stl", ".step", ".stp", ".iges", ".igs", ".sldprt", ".obj", ".3mf", ".ply"];
      const fileExtension = "." + file.name.split(".").pop()?.toLowerCase();
      if (!allowedTypes.includes(fileExtension)) continue;
      const formData = new FormData();
      formData.append('file', file);
      try {
        const response = await fetch('/api/conversion/upload-3d', { method: 'POST', body: formData });
        if (!response.ok) throw new Error('Upload failed');
        const uploadResult = await response.json();
        const thumbnail = await generateThumbnail(file);
        const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
        const initialFile: UploadedFile = {
          id,
          file,
          thumbnail,
          previewPath: uploadResult.previewPath,
          fileType: uploadResult.fileType,
          printType: "sla",
          material: "abs_alike",
          finish: "standard",
          quantity: 1,
          volume: 0,
          weight: 0,
          volumeMethod: 'estimated',
          estimatedCost: 100,
          isCalculatingVolume: true,
        };
        newFiles.push(initialFile);
      } catch {
        const thumbnail = await generateThumbnail(file);
        const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
        newFiles.push({
          id,
          file,
          thumbnail,
          fileType: 'unsupported',
          printType: "sla",
          material: "abs_alike",
          finish: "standard",
          quantity: 1,
          volume: 0,
          weight: 0,
          volumeMethod: 'estimated',
          estimatedCost: 100,
          isCalculatingVolume: true,
        });
      }
    }

    setUploadedFiles((prev) => [...prev, ...newFiles]);

    newFiles.forEach(async (fileObj) => {
      try {
        const { volume, method } = await calculateVolumeFromAPI(fileObj.file);
        const weight = calculateWeight(volume, fileObj.printType, fileObj.material);
        setUploadedFiles((prev) => prev.map((f) => f.id === fileObj.id ? {
          ...f,
          volume,
          weight,
          volumeMethod: method,
          isCalculatingVolume: false,
          estimatedCost: calculateEstimatedCost(volume, weight, f.printType, f.material, f.finish, f.quantity),
        } : f));
      } catch {
        const fallbackVolume = (fileObj.file.size / 1024) * 0.045;
        const fallbackWeight = calculateWeight(fallbackVolume, fileObj.printType, fileObj.material);
        setUploadedFiles((prev) => prev.map((f) => f.id === fileObj.id ? {
          ...f,
          isCalculatingVolume: false,
          volume: fallbackVolume,
          weight: fallbackWeight,
          volumeMethod: 'estimated' as const,
          estimatedCost: calculateEstimatedCost(fallbackVolume, fallbackWeight, f.printType, f.material, f.finish, f.quantity),
        } : f));
      }
    });
  };

  const handleDrop = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragOver(false); handleFileUpload(e.dataTransfer.files); }, []);
  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragOver(true); }, []);
  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragOver(false); }, []);

  const removeFile = useCallback((id: string) => { setUploadedFiles((prev) => prev.filter((file) => file.id !== id)); }, []);

  const updateFileProperty = useCallback((id: string, property: keyof UploadedFile, value: any) => {
    setUploadedFiles((prev) => prev.map((file) => {
      if (file.id !== id) return file;
      let updated = { ...file, [property]: value } as UploadedFile;
      if (property === "printType") {
        const availableMaterials = MATERIALS[value as keyof typeof MATERIALS] || [];
        updated.material = availableMaterials[0]?.value || "";
      }
      if (property === "printType" || property === "material") {
        updated.weight = calculateWeight(
          updated.volume,
          property === "printType" ? value : updated.printType,
          property === "material" ? value : updated.material,
        );
      }
      if (["printType", "material", "finish", "quantity"].includes(property as string)) {
        updated.estimatedCost = calculateEstimatedCost(
          updated.volume,
          updated.weight,
          property === "printType" ? value : updated.printType,
          property === "material" ? value : updated.material,
          property === "finish" ? value : updated.finish,
          property === "quantity" ? value : updated.quantity,
        );
      }
      return updated;
    }));
  }, []);

  const totalCost = useMemo(() => uploadedFiles.reduce((sum, file) => sum + file.estimatedCost, 0), [uploadedFiles]);

  const calculateTaxDetails = () => {
    const subtotal = totalCost;
    const discountSettings = JSON.parse(localStorage.getItem('discountSettings') || '{"enabled": false, "percentage": 0}');
    const volumeDiscountSlabs = JSON.parse(localStorage.getItem('volumeDiscountSlabs') || '[]');
    const totalVolume = uploadedFiles.reduce((sum, file) => sum + (file.volume * file.quantity), 0);
    let volumeDiscount = 0; let appliedVolumeDiscount = '';
    for (const slab of volumeDiscountSlabs.sort((a: any, b: any) => b.minVolume - a.minVolume)) {
      if (totalVolume >= slab.minVolume) { volumeDiscount = slab.discount; appliedVolumeDiscount = `${slab.discount}% (${slab.label})`; break; }
    }
    let nearSlabMessage = '';
    const sortedSlabs = volumeDiscountSlabs.sort((a: any, b: any) => a.minVolume - b.minVolume);
    for (const slab of sortedSlabs) {
      if (totalVolume < slab.minVolume) {
        const threshold = slab.minVolume * 0.7;
        if (totalVolume >= threshold) {
          const remaining = slab.minVolume - totalVolume;
          nearSlabMessage = `To get ${slab.discount}% extra discount (${slab.label}), add ${remaining.toFixed(0)} cm³ more volume.`;
        }
        break;
      }
    }
    const regularDiscountAmount = discountSettings.enabled ? (subtotal * discountSettings.percentage) / 100 : 0;
    const volumeDiscountAmount = (subtotal * volumeDiscount) / 100;
    const totalDiscountAmount = regularDiscountAmount + volumeDiscountAmount;
    const afterDiscount = subtotal - totalDiscountAmount;
    const cgstAmount = quotationCharges.igst > 0 ? 0 : (afterDiscount * quotationCharges.cgst) / 100;
    const sgstAmount = quotationCharges.igst > 0 ? 0 : (afterDiscount * quotationCharges.sgst) / 100;
    const igstAmount = quotationCharges.igst > 0 ? (afterDiscount * quotationCharges.igst) / 100 : 0;
    const totalTax = cgstAmount + sgstAmount + igstAmount;
    const totalAfterTax = afterDiscount + totalTax;
    const grandTotal = totalAfterTax + quotationCharges.packagingCharges + quotationCharges.courierCharges;
    return { subtotal, regularDiscountAmount, volumeDiscountAmount, appliedVolumeDiscount, totalDiscountAmount, afterDiscount, cgstAmount, sgstAmount, igstAmount, totalTax, totalAfterTax, grandTotal, totalVolume, nearSlabMessage, discountSettings, volumeDiscount };
  };
  const taxDetails = useMemo(() => calculateTaxDetails(), [totalCost, uploadedFiles, quotationCharges]);

  const recalculateAllCosts = useCallback(() => {
    setUploadedFiles(prev => prev.map(file => ({
      ...file,
      estimatedCost: calculateEstimatedCost(
        file.volume,
        file.weight,
        file.printType,
        file.material,
        file.finish,
        file.quantity
      )
    })));
  }, []);

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'minimumPriceSettings') recalculateAllCosts();
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [recalculateAllCosts]);

  const handleSignOut = useCallback(async () => {
    try { await signOut(); } catch (error) { console.error('Sign out failed:', error); }
  }, [signOut]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-[#2563eb] rounded-lg flex items-center justify-center"><span className="text-white font-bold text-sm">3D</span></div>
              <span className="text-xl font-bold text-gray-900">PrintQuote</span>
            </div>
            <div className="flex items-center space-x-4">
              {isAuthenticated && user ? (
                <div className="flex items-center space-x-4">
                  <span className="text-sm text-gray-600">Welcome, <span className="font-medium">{user.fullName}</span></span>
                  <Link to="/admin"><Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900"><Settings className="w-4 h-4 mr-2" />Admin</Button></Link>
                  <Button variant="ghost" size="sm" onClick={handleSignOut} className="text-gray-600 hover:text-gray-900"><LogOut className="w-4 h-4 mr-2" />Sign Out</Button>
                </div>
              ) : (
                <div className="flex items-center space-x-3">
                  <Link to="/signin"><Button variant="ghost" size="sm">Sign In</Button></Link>
                  <Link to="/signup"><Button size="sm" className="bg-[#2563eb] hover:bg-[#1d4ed8]">Sign Up</Button></Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 sm:text-5xl">Instant 3D Printing Quotation</h1>
            <p className="mt-6 text-xl text-gray-600 max-w-3xl mx-auto">Upload your CAD files and get an instant price estimate for your 3D printing project.</p>
            <div className="mt-10">
              <Button size="lg" className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-8 py-3 text-lg" onClick={() => fileInputRef.current?.click()}>Upload Files</Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <FileUploadArea
          isDragOver={isDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        />
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".stl,.step,.stp,.iges,.igs,.sldprt,.obj,.3mf,.ply"
          className="hidden"
          onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
        />

        {uploadedFiles.length > 0 && (
          <div className="mt-8 space-y-8">
            <FileTable
              uploadedFiles={uploadedFiles}
              materials={MATERIALS}
              printTypes={PRINT_TYPES as unknown as any[]}
              finishes={FINISHES as unknown as any[]}
              onUpdateFile={updateFileProperty}
              onRemoveFile={removeFile}
            />

            <div className="text-center">
              <Button size="lg" className="px-8 py-3 text-lg bg-green-600 hover:bg-green-700" onClick={() => { document.getElementById('client-info')?.scrollIntoView({ behavior: 'smooth' }); }}>Generate Quotation</Button>
              <p className="text-sm text-gray-500 mt-2">Complete client information below to generate your quotation</p>
            </div>

            <ClientInfoForm
              clientInfo={clientInfo}
              quotationCharges={quotationCharges}
              onClientInfoChange={(field, value) => setClientInfo(prev => ({ ...prev, [field]: field === 'sameAsbilling' && value ? (prev.sameAsbilling = value, prev.shippingAddress = prev.billingAddress, value) : value }))}
              onChargesChange={(field, value) => setQuotationCharges(prev => ({ ...prev, [field]: value }))}
            />

            <QuotationSummary
              uploadedFiles={uploadedFiles}
              taxDetails={taxDetails as any}
              quotationCharges={quotationCharges}
            />

            <div className="flex justify-center">
              <QuotationGenerator
                quotationData={{
                  files: uploadedFiles,
                  clientInfo: {
                    name: clientInfo.name,
                    gstNumber: clientInfo.gstNumber,
                    billingAddress: clientInfo.billingAddress,
                    shippingAddress: clientInfo.sameAsbilling ? clientInfo.billingAddress : clientInfo.shippingAddress,
                  },
                  charges: quotationCharges,
                  totalCost,
                  taxDetails: {
                    subtotal: taxDetails.subtotal,
                    cgstAmount: taxDetails.cgstAmount,
                    sgstAmount: taxDetails.sgstAmount,
                    igstAmount: taxDetails.igstAmount,
                    totalTax: taxDetails.totalTax,
                    grandTotal: taxDetails.grandTotal,
                  },
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
