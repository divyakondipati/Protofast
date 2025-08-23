import { useState, useRef, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import { VolumeCalculationResponse } from "@shared/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Upload, Download, Mail, ZoomIn, User, LogOut, Menu, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import ThreeDViewer from "@/components/ThreeDViewer";
import QuotationGenerator from "@/components/QuotationGenerator";

interface UploadedFile {
  id: string;
  file: File;
  thumbnail: string;
  previewPath?: string; // Path to 3D file for preview (STL/GLTF)
  fileType?: 'stl' | 'gltf' | 'unsupported'; // Type of 3D preview available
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
];

const MATERIALS = {
  fdm: [
    { value: "pla", label: "PLA", density: 1.24, pricePerGram: 8 }, // ₹8 per gram
    { value: "abs", label: "ABS", density: 1.175, pricePerGram: 12 }, // ₹12 per gram
    { value: "petg", label: "PETG", density: 1.27, pricePerGram: 15 }, // ₹15 per gram
  ],
  sla: [
    { value: "abs_alike", label: "ABS Alike", density: 1.1, pricePerGram: 12 }, // ₹12 per gram
    { value: "clear_transparent", label: "Clear Transparent", density: 1.05, pricePerGram: 12 }, // ₹12 per gram
    { value: "black_8k_brittle", label: "Black 8K Brittle", density: 1.15, pricePerGram: 12 }, // ₹12 per gram
  ],
  metal: [
    { value: "stainless_steel", label: "Stainless Steel", density: 7.9, pricePerGram: 180 }, // ₹180 per gram
    { value: "aluminum", label: "Aluminum", density: 2.7, pricePerGram: 120 }, // ₹120 per gram
    { value: "titanium", label: "Titanium", density: 4.5, pricePerGram: 850 }, // ₹850 per gram
  ],
};

const FINISHES = [
  { value: "standard", label: "Standard", priceMultiplier: 1.0 },
  { value: "smooth", label: "Smooth", priceMultiplier: 1.3 },
  { value: "painted", label: "Painted", priceMultiplier: 1.8 },
];

export default function Index() {
  const { user, isAuthenticated, signOut } = useAuth();
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Client information and charges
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
    cgst: 9, // default 9%
    sgst: 9, // default 9%
    igst: 0, // default 0%
    packagingCharges: 50, // default ₹50
    courierCharges: 100, // default ₹100
  });

  const generateThumbnail = async (file: File): Promise<string> => {
    return new Promise((resolve) => {
      try {
        const fileExtension = file.name.split('.').pop()?.toLowerCase() || '';

        // Create a high-quality thumbnail based on file type
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          console.error('Failed to get canvas context');
          resolve('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');
          return;
        }

        canvas.width = 200;
        canvas.height = 200;

        // Create gradient background
        const gradient = ctx.createRadialGradient(100, 100, 0, 100, 100, 100);
        gradient.addColorStop(0, "#ffffff");
        gradient.addColorStop(1, "#f8fafc");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 200, 200);

        // Add subtle border
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, 200, 200);

        // File type specific designs
        const centerX = 100;
        const centerY = 90;

        // Set colors based on file type
        let primaryColor = "#2563eb";
        let secondaryColor = "#1d4ed8";
        let shadowColor = "#94a3b8";
        let fileTypeLabel = "";

        switch (fileExtension) {
          case 'stl':
            primaryColor = "#059669";
            secondaryColor = "#047857";
            shadowColor = "#6b7280";
            fileTypeLabel = "STL";
            break;
          case 'step':
          case 'stp':
            primaryColor = "#dc2626";
            secondaryColor = "#b91c1c";
            shadowColor = "#6b7280";
            fileTypeLabel = "STEP";
            break;
          case 'iges':
          case 'igs':
            primaryColor = "#7c3aed";
            secondaryColor = "#6d28d9";
            shadowColor = "#6b7280";
            fileTypeLabel = "IGES";
            break;
          case 'sldprt':
            primaryColor = "#ea580c";
            secondaryColor = "#c2410c";
            shadowColor = "#6b7280";
            fileTypeLabel = "SLDPRT";
            break;
          case 'obj':
            primaryColor = "#0891b2";
            secondaryColor = "#0e7490";
            shadowColor = "#6b7280";
            fileTypeLabel = "OBJ";
            break;
          default:
            fileTypeLabel = fileExtension.toUpperCase();
        }

        // Draw enhanced 3D cube with perspective
        const size = 45;

        // Shadow (drawn first, behind the object)
        ctx.fillStyle = shadowColor;
        ctx.globalAlpha = 0.3;
        ctx.fillRect(centerX - size + 8, centerY + 8, size * 2, size);
        ctx.globalAlpha = 1;

        // Back face
        ctx.fillStyle = shadowColor;
        ctx.fillRect(centerX - size + 15, centerY - 15, size * 1.5, size);

        // Left face
        ctx.fillStyle = secondaryColor;
        ctx.beginPath();
        ctx.moveTo(centerX - size, centerY);
        ctx.lineTo(centerX - size + 15, centerY - 15);
        ctx.lineTo(centerX - size + 15, centerY - 15 + size);
        ctx.lineTo(centerX - size, centerY + size);
        ctx.closePath();
        ctx.fill();

        // Main front face
        ctx.fillStyle = primaryColor;
        ctx.fillRect(centerX - size, centerY, size * 1.5, size);

        // Top face
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.moveTo(centerX - size, centerY);
        ctx.lineTo(centerX - size + 15, centerY - 15);
        ctx.lineTo(centerX - size + 15 + size * 1.5, centerY - 15);
        ctx.lineTo(centerX - size + size * 1.5, centerY);
        ctx.closePath();
        ctx.fill();

        // Add some geometric details
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.7;

        // Grid lines on front face
        for (let i = 1; i < 3; i++) {
          const x = centerX - size + (size * 1.5 * i / 3);
          ctx.beginPath();
          ctx.moveTo(x, centerY);
          ctx.lineTo(x, centerY + size);
          ctx.stroke();
        }

        for (let i = 1; i < 3; i++) {
          const y = centerY + (size * i / 3);
          ctx.beginPath();
          ctx.moveTo(centerX - size, y);
          ctx.lineTo(centerX - size + size * 1.5, y);
          ctx.stroke();
        }

        ctx.globalAlpha = 1;

        // Add file extension label
        ctx.fillStyle = "#374151";
        ctx.font = "bold 14px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(fileTypeLabel, centerX, centerY + size + 25);

        // Add file size info
        const fileSizeMB = (file.size / 1024 / 1024).toFixed(1);
        ctx.fillStyle = "#6b7280";
        ctx.font = "10px 'Segoe UI', sans-serif";
        ctx.fillText(`${fileSizeMB} MB`, centerX, centerY + size + 40);

        // Add small 3D icon in corner
        ctx.fillStyle = primaryColor;
        ctx.font = "bold 12px 'Segoe UI', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("3D", 10, 20);

        resolve(canvas.toDataURL("image/png"));
      } catch (error) {
        console.error('Error generating thumbnail:', error);
        // Fallback to a simple colored rectangle
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (ctx) {
          canvas.width = 200;
          canvas.height = 200;
          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(0, 0, 200, 200);
          ctx.fillStyle = "#6b7280";
          ctx.font = "16px Arial";
          ctx.textAlign = "center";
          ctx.fillText("3D File", 100, 100);
          resolve(canvas.toDataURL("image/png"));
        } else {
          resolve('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');
        }
      }
    });
  };

  const calculateVolumeFromAPI = async (file: File): Promise<{volume: number, method: 'calculated' | 'estimated'}> => {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/calculate-volume', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: VolumeCalculationResponse = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Volume calculation failed');
      }

      // Convert from mm³ to cm³ (divide by 1000)
      const volumeInCm3 = data.volume / 1000;

      return {
        volume: Math.round(volumeInCm3 * 100) / 100, // Round to 2 decimal places
        method: data.method
      };
    } catch (error) {
      console.error('Volume calculation error:', error);
      // Fallback: estimate volume based on file size (in cm³)
      const estimatedVolumeInCm3 = (file.size / 1024) * 0.045; // Rough estimation in cm³
      return {
        volume: Math.round(estimatedVolumeInCm3 * 100) / 100,
        method: 'estimated'
      };
    }
  };

  const calculateWeight = (volume: number, printType: string, material: string): number => {
    const materialData = MATERIALS[printType as keyof typeof MATERIALS]?.find(
      (m) => m.value === material,
    );
    const density = materialData?.density || 1.175; // Default to ABS density

    // Weight = volume (cm³) × density (g/cm³)
    return Math.round(volume * density * 100) / 100; // Round to 2 decimal places
  };

  const calculateEstimatedCost = (
    volume: number,
    weight: number,
    printType: string,
    material: string,
    finish: string,
    quantity: number,
  ): number => {
    // Weight-based pricing in INR
    const materialData = MATERIALS[printType as keyof typeof MATERIALS]?.find(
      (m) => m.value === material,
    );
    const pricePerGram = materialData?.pricePerGram || 12; // Default to ABS price

    const materialCost = weight * pricePerGram;
    const finishMultiplier = FINISHES.find((f) => f.value === finish)?.priceMultiplier || 1;
    const calculatedPrice = materialCost * finishMultiplier * quantity;

    // Get minimum price settings from localStorage
    const minimumPriceSettings = localStorage.getItem('minimumPriceSettings');
    const settings = minimumPriceSettings ? JSON.parse(minimumPriceSettings) : { enabled: true, amount: 200 };

    // Apply minimum price only if enabled
    if (settings.enabled) {
      return Math.round(Math.max(calculatedPrice, settings.amount));
    } else {
      return Math.round(calculatedPrice);
    }
  };

  const handleFileUpload = async (files: FileList) => {
    const newFiles: UploadedFile[] = [];

    for (const file of Array.from(files)) {
      const allowedTypes = [".stl", ".step", ".stp", ".iges", ".igs", ".sldprt", ".obj", ".3mf", ".ply"];
      const fileExtension = "." + file.name.split(".").pop()?.toLowerCase();

      if (allowedTypes.includes(fileExtension)) {
        // Upload file to conversion service
        const formData = new FormData();
        formData.append('file', file);

        try {
          const response = await fetch('/api/conversion/upload-3d', {
            method: 'POST',
            body: formData,
          });

          if (!response.ok) {
            throw new Error('Upload failed');
          }

          const uploadResult = await response.json();
          const thumbnail = await generateThumbnail(file);
          const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);

          // Create initial file object with 3D preview info
          const initialFile: UploadedFile = {
            id,
            file,
            thumbnail,
            previewPath: uploadResult.previewPath,
            fileType: uploadResult.fileType,
            printType: "sla",
            material: "abs_alike", // Default SLA material
            finish: "standard",
            quantity: 1,
            volume: 0,
            weight: 0,
            volumeMethod: 'estimated',
            estimatedCost: 100, // Minimum price while calculating (INR)
            isCalculatingVolume: true,
          };

          newFiles.push(initialFile);
        } catch (error) {
          console.error(`Failed to upload ${file.name}:`, error);
          // Fallback to basic upload without 3D preview
          const thumbnail = await generateThumbnail(file);
          const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);

          const initialFile: UploadedFile = {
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
          };

          newFiles.push(initialFile);
        }
      }
    }

    setUploadedFiles((prev) => [...prev, ...newFiles]);

    // Calculate volumes for each new file asynchronously
    newFiles.forEach(async (fileObj) => {
      try {
        const { volume, method } = await calculateVolumeFromAPI(fileObj.file);
        const weight = calculateWeight(volume, fileObj.printType, fileObj.material);

        setUploadedFiles((prev) =>
          prev.map((f) => {
            if (f.id === fileObj.id) {
              const updatedFile = {
                ...f,
                volume,
                weight,
                volumeMethod: method,
                isCalculatingVolume: false,
                estimatedCost: calculateEstimatedCost(volume, weight, f.printType, f.material, f.finish, f.quantity),
              };
              return updatedFile;
            }
            return f;
          })
        );
      } catch (error) {
        console.error(`Failed to calculate volume for ${fileObj.file.name}:`, error);
        // Update with error state
        const fallbackVolume = (fileObj.file.size / 1024) * 0.045; // Fallback estimation in cm³
        const fallbackWeight = calculateWeight(fallbackVolume, fileObj.printType, fileObj.material);

        setUploadedFiles((prev) =>
          prev.map((f) => {
            if (f.id === fileObj.id) {
              return {
                ...f,
                isCalculatingVolume: false,
                volume: fallbackVolume,
                weight: fallbackWeight,
                volumeMethod: 'estimated' as const,
                estimatedCost: calculateEstimatedCost(fallbackVolume, fallbackWeight, f.printType, f.material, f.finish, f.quantity),
              };
            }
            return f;
          })
        );
      }
    });
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFileUpload(e.dataTransfer.files);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const removeFile = (id: string) => {
    setUploadedFiles((prev) => prev.filter((file) => file.id !== id));
  };

  const updateFileProperty = (
    id: string,
    property: keyof UploadedFile,
    value: any,
  ) => {
    setUploadedFiles((prev) =>
      prev.map((file) => {
        if (file.id === id) {
          let updated = { ...file, [property]: value };

          // If print type changes, reset material to first available option
          if (property === "printType") {
            const availableMaterials = MATERIALS[value as keyof typeof MATERIALS] || [];
            updated.material = availableMaterials[0]?.value || "";
          }

          // Recalculate weight and cost for relevant property changes
          if (property === "printType" || property === "material") {
            updated.weight = calculateWeight(
              updated.volume,
              property === "printType" ? value : updated.printType,
              property === "material" ? value : updated.material
            );
          }

          if (
            property === "printType" ||
            property === "material" ||
            property === "finish" ||
            property === "quantity"
          ) {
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
        }
        return file;
      }),
    );
  };

  const totalCost = uploadedFiles.reduce(
    (sum, file) => sum + file.estimatedCost,
    0,
  );

  // Calculate tax and final amounts with discounts
  const calculateTaxDetails = () => {
    const subtotal = totalCost;

    // Get discount settings
    const discountSettings = JSON.parse(localStorage.getItem('discountSettings') || '{"enabled": false, "percentage": 0}');
    const volumeDiscountSlabs = JSON.parse(localStorage.getItem('volumeDiscountSlabs') || '[]');

    // Calculate total volume
    const totalVolume = uploadedFiles.reduce((sum, file) => sum + (file.volume * file.quantity), 0);

    // Calculate volume-based discount
    let volumeDiscount = 0;
    let appliedVolumeDiscount = '';
    for (const slab of volumeDiscountSlabs.sort((a: any, b: any) => b.minVolume - a.minVolume)) {
      if (totalVolume >= slab.minVolume) {
        volumeDiscount = slab.discount;
        appliedVolumeDiscount = `${slab.discount}% (${slab.label})`;
        break;
      }
    }

    // Calculate near-slab notification
    let nearSlabMessage = '';
    const sortedSlabs = volumeDiscountSlabs.sort((a: any, b: any) => a.minVolume - b.minVolume);
    for (const slab of sortedSlabs) {
      if (totalVolume < slab.minVolume) {
        const threshold = slab.minVolume * 0.7; // 70% threshold
        if (totalVolume >= threshold) {
          const remaining = slab.minVolume - totalVolume;
          nearSlabMessage = `To get ${slab.discount}% extra discount (${slab.label}), add ${remaining.toFixed(0)} cm³ more volume.`;
        }
        break;
      }
    }

    // Calculate discounts
    const regularDiscountAmount = discountSettings.enabled ? (subtotal * discountSettings.percentage) / 100 : 0;
    const volumeDiscountAmount = (subtotal * volumeDiscount) / 100;
    const totalDiscountAmount = regularDiscountAmount + volumeDiscountAmount;
    const afterDiscount = subtotal - totalDiscountAmount;

    // Calculate taxes on discounted amount
    const cgstAmount = quotationCharges.igst > 0 ? 0 : (afterDiscount * quotationCharges.cgst) / 100;
    const sgstAmount = quotationCharges.igst > 0 ? 0 : (afterDiscount * quotationCharges.sgst) / 100;
    const igstAmount = quotationCharges.igst > 0 ? (afterDiscount * quotationCharges.igst) / 100 : 0;
    const totalTax = cgstAmount + sgstAmount + igstAmount;
    const totalAfterTax = afterDiscount + totalTax;
    const grandTotal = totalAfterTax + quotationCharges.packagingCharges + quotationCharges.courierCharges;

    return {
      subtotal,
      regularDiscountAmount,
      volumeDiscountAmount,
      appliedVolumeDiscount,
      totalDiscountAmount,
      afterDiscount,
      cgstAmount,
      sgstAmount,
      igstAmount,
      totalTax,
      totalAfterTax,
      grandTotal,
      totalVolume,
      nearSlabMessage,
      discountSettings,
      volumeDiscount
    };
  };

  const taxDetails = calculateTaxDetails();

  // Function to recalculate all file costs (useful when minimum price settings change)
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

  // Listen for minimum price setting changes
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'minimumPriceSettings') {
        // Recalculate all costs when minimum price settings change
        recalculateAllCosts();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [recalculateAllCosts]);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-[#2563eb] rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">3D</span>
              </div>
              <span className="text-xl font-bold text-gray-900">PrintQuote</span>
            </div>

            <div className="flex items-center space-x-4">
              {isAuthenticated && user ? (
                <div className="flex items-center space-x-4">
                  <span className="text-sm text-gray-600">
                    Welcome, <span className="font-medium">{user.fullName}</span>
                  </span>
                  <Link to="/admin">
                    <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900">
                      <Settings className="w-4 h-4 mr-2" />
                      Admin
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSignOut}
                    className="text-gray-600 hover:text-gray-900"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign Out
                  </Button>
                </div>
              ) : (
                <div className="flex items-center space-x-3">
                  <Link to="/signin">
                    <Button variant="ghost" size="sm">
                      Sign In
                    </Button>
                  </Link>
                  <Link to="/signup">
                    <Button size="sm" className="bg-[#2563eb] hover:bg-[#1d4ed8]">
                      Sign Up
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 sm:text-5xl">
              Instant 3D Printing Quotation
            </h1>
            <p className="mt-6 text-xl text-gray-600 max-w-3xl mx-auto">
              Upload your CAD files and get an instant price estimate for your
              3D printing project.
            </p>
            <div className="mt-10">
              <Button
                size="lg"
                className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-8 py-3 text-lg"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-2 h-5 w-5" />
                Upload Files
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* File Upload Area */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Upload CAD Files</CardTitle>
            <CardDescription>
              Supported formats: STL, STEP, OBJ, 3MF, PLY
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                "border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer",
                isDragOver
                  ? "border-[#2563eb] bg-blue-50"
                  : "border-gray-300 hover:border-gray-400",
              )}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p className="text-lg font-medium text-gray-900 mb-2">
                Drop files here or click to upload
              </p>
              <p className="text-gray-500">
                You can upload multiple files at once
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".stl,.step,.stp,.iges,.igs,.sldprt,.obj,.3mf,.ply"
                className="hidden"
                onChange={(e) =>
                  e.target.files && handleFileUpload(e.target.files)
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* File Table */}
        {uploadedFiles.length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Uploaded Files</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        #
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        File Name
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        Preview
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        Print Type
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        Material
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        Finish
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        Qty
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        Cost
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-gray-700">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {uploadedFiles.map((file, index) => (
                      <tr key={file.id} className="border-b border-gray-100">
                        <td className="py-4 px-2">{index + 1}</td>
                        <td className="py-4 px-2">
                          <div className="font-medium text-gray-900 truncate max-w-xs">
                            {file.file.name}
                          </div>
                          <div className="text-sm text-gray-500">
                            {(file.file.size / 1024 / 1024).toFixed(2)} MB
                          </div>
                          <div className="text-xs text-gray-400">
                            {file.isCalculatingVolume ? (
                              <span className="inline-flex items-center">
                                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600 mr-1"></div>
                                Calculating volume...
                              </span>
                            ) : (
                              <div>
                                <div>{file.volume.toFixed(2)} cm³ ({file.volumeMethod})</div>
                                <div>Weight: {file.weight.toFixed(2)}g</div>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-2">
                          <Dialog>
                            <DialogTrigger asChild>
                              <div className="relative cursor-pointer group">
                                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-100 rounded-lg shadow-sm overflow-hidden border border-gray-200">
                                  {file.fileType === 'stl' || file.fileType === 'gltf' ? (
                                    <ThreeDViewer
                                      fileUrl={file.previewPath || ''}
                                      fileName={file.file.name}
                                      className="w-full h-full"
                                      isPreview={true}
                                    />
                                  ) : (
                                    <img
                                      src={file.thumbnail}
                                      alt={file.file.name}
                                      className="w-full h-full object-contain hover:scale-105 transition-transform duration-200"
                                    />
                                  )}
                                </div>
                                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 rounded-lg flex items-center justify-center transition-all">
                                  <ZoomIn className="h-4 w-4 text-white opacity-0 group-hover:opacity-100" />
                                </div>
                              </div>
                            </DialogTrigger>
                            <DialogContent className="max-w-6xl max-h-[90vh]">
                              <DialogHeader>
                                <DialogTitle className="text-xl">{file.file.name}</DialogTitle>
                              </DialogHeader>
                              <div className="flex justify-center p-4">
                                {file.fileType === 'stl' || file.fileType === 'gltf' ? (
                                  <div className="w-full h-[500px] bg-gray-900 rounded-lg">
                                    <ThreeDViewer
                                      fileUrl={file.previewPath || ''}
                                      fileName={file.file.name}
                                      className="w-full h-full rounded-lg"
                                    />
                                  </div>
                                ) : (
                                  <div className="bg-gray-50 rounded-lg p-8 max-w-full">
                                    <img
                                      src={file.thumbnail}
                                      alt={file.file.name}
                                      className="max-w-full max-h-[500px] object-contain rounded-lg shadow-lg"
                                    />
                                  </div>
                                )}
                              </div>
                              <div className="text-center text-sm text-gray-500 mt-2">
                                File size: {(file.file.size / 1024 / 1024).toFixed(2)} MB
                                {file.fileType && (
                                  <span className="ml-2">• Type: {file.fileType.toUpperCase()}</span>
                                )}
                              </div>
                            </DialogContent>
                          </Dialog>
                        </td>
                        <td className="py-4 px-2">
                          <Select
                            value={file.printType}
                            onValueChange={(value) =>
                              updateFileProperty(file.id, "printType", value)
                            }
                          >
                            <SelectTrigger className="w-20">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {PRINT_TYPES.map((printType) => (
                                <SelectItem
                                  key={printType.value}
                                  value={printType.value}
                                >
                                  {printType.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-4 px-2">
                          <Select
                            value={file.material}
                            onValueChange={(value) =>
                              updateFileProperty(file.id, "material", value)
                            }
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(MATERIALS[file.printType as keyof typeof MATERIALS] || []).map((material) => (
                                <SelectItem
                                  key={material.value}
                                  value={material.value}
                                >
                                  {material.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-4 px-2">
                          <Select
                            value={file.finish}
                            onValueChange={(value) =>
                              updateFileProperty(file.id, "finish", value)
                            }
                          >
                            <SelectTrigger className="w-28">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {FINISHES.map((finish) => (
                                <SelectItem
                                  key={finish.value}
                                  value={finish.value}
                                >
                                  {finish.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-4 px-2">
                          <Input
                            type="number"
                            min="1"
                            value={file.quantity}
                            onChange={(e) =>
                              updateFileProperty(
                                file.id,
                                "quantity",
                                parseInt(e.target.value) || 1,
                              )
                            }
                            className="w-16"
                          />
                        </td>
                        <td className="py-4 px-2 font-medium">
                          ₹{file.estimatedCost.toLocaleString('en-IN')}
                        </td>
                        <td className="py-4 px-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFile(file.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-4">
                {uploadedFiles.map((file, index) => (
                  <Card key={file.id} className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <Badge variant="secondary">#{index + 1}</Badge>
                        <div>
                          <h4 className="font-medium text-gray-900 truncate max-w-xs">
                            {file.file.name}
                          </h4>
                          <p className="text-sm text-gray-500">
                            {(file.file.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                          <p className="text-xs text-gray-400">
                            {file.isCalculatingVolume ? (
                              <span className="inline-flex items-center">
                                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600 mr-1"></div>
                                Calculating volume...
                              </span>
                            ) : (
                              <span>
                                {file.volume.toFixed(2)} cm³ • {file.weight.toFixed(2)}g ({file.volumeMethod})
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeFile(file.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex items-center space-x-4 mb-4">
                      <Dialog>
                        <DialogTrigger asChild>
                          <div className="relative cursor-pointer group">
                            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gray-100 rounded-lg shadow-sm overflow-hidden border border-gray-200">
                              <img
                                src={file.thumbnail}
                                alt={file.file.name}
                                className="w-full h-full object-contain hover:scale-105 transition-transform duration-200"
                              />
                            </div>
                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 rounded-lg flex items-center justify-center transition-all">
                              <ZoomIn className="h-5 w-5 text-white opacity-0 group-hover:opacity-100" />
                            </div>
                          </div>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl">
                          <DialogHeader>
                            <DialogTitle className="text-xl">{file.file.name}</DialogTitle>
                          </DialogHeader>
                          <div className="flex justify-center p-4">
                            <div className="bg-gray-50 rounded-lg p-8 max-w-full">
                              <img
                                src={file.thumbnail}
                                alt={file.file.name}
                                className="max-w-full max-h-[500px] object-contain rounded-lg shadow-lg"
                              />
                            </div>
                          </div>
                          <div className="text-center text-sm text-gray-500 mt-2">
                            File size: {(file.file.size / 1024 / 1024).toFixed(2)} MB
                          </div>
                        </DialogContent>
                      </Dialog>

                      <div className="flex-1 space-y-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium">Print Type:</span>
                          <Select
                            value={file.printType}
                            onValueChange={(value) =>
                              updateFileProperty(file.id, "printType", value)
                            }
                          >
                            <SelectTrigger className="w-20">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {PRINT_TYPES.map((printType) => (
                                <SelectItem
                                  key={printType.value}
                                  value={printType.value}
                                >
                                  {printType.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium">Material:</span>
                          <Select
                            value={file.material}
                            onValueChange={(value) =>
                              updateFileProperty(file.id, "material", value)
                            }
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(MATERIALS[file.printType as keyof typeof MATERIALS] || []).map((material) => (
                                <SelectItem
                                  key={material.value}
                                  value={material.value}
                                >
                                  {material.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium">Finish:</span>
                          <Select
                            value={file.finish}
                            onValueChange={(value) =>
                              updateFileProperty(file.id, "finish", value)
                            }
                          >
                            <SelectTrigger className="w-24">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {FINISHES.map((finish) => (
                                <SelectItem
                                  key={finish.value}
                                  value={finish.value}
                                >
                                  {finish.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium">Qty:</span>
                          <Input
                            type="number"
                            min="1"
                            value={file.quantity}
                            onChange={(e) =>
                              updateFileProperty(
                                file.id,
                                "quantity",
                                parseInt(e.target.value) || 1,
                              )
                            }
                            className="w-16"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-lg font-bold text-[#2563eb]">
                        ₹{file.estimatedCost.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Generate Quotation Button */}
        {uploadedFiles.length > 0 && (
          <div className="text-center mb-8">
            <Button
              size="lg"
              className="px-8 py-3 text-lg bg-green-600 hover:bg-green-700"
              onClick={() => {
                // Scroll to client information section
                document.getElementById('client-info')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Generate Quotation
            </Button>
            <p className="text-sm text-gray-500 mt-2">
              Complete client information below to generate your quotation
            </p>
          </div>
        )}

        {/* Client Information */}
        {uploadedFiles.length > 0 && (
          <Card id="client-info">
            <CardHeader>
              <CardTitle>Client Information</CardTitle>
              <CardDescription>
                Enter client details for quotation generation
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="clientName">Client Name *</Label>
                    <Input
                      id="clientName"
                      value={clientInfo.name}
                      onChange={(e) => setClientInfo(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter client name"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="clientEmail">Email *</Label>
                      <Input
                        id="clientEmail"
                        type="email"
                        value={clientInfo.email}
                        onChange={(e) => setClientInfo(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="client@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="clientPhone">Phone *</Label>
                      <Input
                        id="clientPhone"
                        type="tel"
                        value={clientInfo.phone}
                        onChange={(e) => setClientInfo(prev => ({ ...prev, phone: e.target.value }))}
                        placeholder="+91 9876543210"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="gstNumber">GST Number</Label>
                    <Input
                      id="gstNumber"
                      value={clientInfo.gstNumber}
                      onChange={(e) => setClientInfo(prev => ({ ...prev, gstNumber: e.target.value }))}
                      placeholder="Enter GST number (optional)"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="billingAddress">Billing Address *</Label>
                    <Textarea
                      id="billingAddress"
                      value={clientInfo.billingAddress}
                      onChange={(e) => setClientInfo(prev => ({ ...prev, billingAddress: e.target.value }))}
                      placeholder="Enter complete billing address"
                      rows={3}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="sameAsBilling"
                        checked={clientInfo.sameAsbilling}
                        onChange={(e) => setClientInfo(prev => ({
                          ...prev,
                          sameAsbilling: e.target.checked,
                          shippingAddress: e.target.checked ? prev.billingAddress : prev.shippingAddress
                        }))}
                        className="rounded"
                      />
                      <Label htmlFor="sameAsBilling">Shipping address same as billing</Label>
                    </div>
                  </div>

                  {!clientInfo.sameAsbilling && (
                    <div className="space-y-2">
                      <Label htmlFor="shippingAddress">Shipping Address *</Label>
                      <Textarea
                        id="shippingAddress"
                        value={clientInfo.shippingAddress}
                        onChange={(e) => setClientInfo(prev => ({ ...prev, shippingAddress: e.target.value }))}
                        placeholder="Enter shipping address"
                        rows={3}
                      />
                    </div>
                  )}

                  {/* Editable Charges */}
                  <div className="space-y-4 pt-4 border-t">
                    <h4 className="font-medium text-gray-900">Additional Charges</h4>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="packagingCharges">Packaging Charges (₹)</Label>
                        <Input
                          id="packagingCharges"
                          type="number"
                          value={quotationCharges.packagingCharges}
                          onChange={(e) => setQuotationCharges(prev => ({
                            ...prev,
                            packagingCharges: parseFloat(e.target.value) || 0
                          }))}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="courierCharges">Courier Charges (₹)</Label>
                        <Input
                          id="courierCharges"
                          type="number"
                          value={quotationCharges.courierCharges}
                          onChange={(e) => setQuotationCharges(prev => ({
                            ...prev,
                            courierCharges: parseFloat(e.target.value) || 0
                          }))}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quotation Summary */}
        {uploadedFiles.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Quotation Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid lg:grid-cols-3 gap-6">
                {/* File Summary */}
                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">File Summary</h4>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Number of files:</span>
                      <span className="font-medium">{uploadedFiles.length}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Total items:</span>
                      <span className="font-medium">
                        {uploadedFiles.reduce((sum, file) => sum + file.quantity, 0)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Total volume:</span>
                      <span className="font-medium">
                        {uploadedFiles.reduce(
                          (sum, file) => sum + (file.volume * file.quantity),
                          0,
                        ).toFixed(2)} cm³
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Total weight:</span>
                      <span className="font-medium">
                        {uploadedFiles.reduce(
                          (sum, file) => sum + (file.weight * file.quantity),
                          0,
                        ).toFixed(2)} g
                      </span>
                    </div>
                  </div>

                  {/* Near-slab Discount Notification */}
                  {taxDetails.nearSlabMessage && (
                    <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                      <div className="flex items-center">
                        <div className="flex-shrink-0">
                          <svg className="h-5 w-5 text-orange-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div className="ml-3">
                          <h4 className="text-sm font-medium text-orange-800">
                            Volume Discount Opportunity!
                          </h4>
                          <p className="text-sm text-orange-700">
                            {taxDetails.nearSlabMessage}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Cost Breakdown */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-gray-900">Cost Breakdown</h4>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Subtotal:</span>
                      <span className="font-medium">₹{taxDetails.subtotal.toLocaleString('en-IN')}</span>
                    </div>

                    {/* Discount Section */}
                    {(taxDetails.regularDiscountAmount > 0 || taxDetails.volumeDiscountAmount > 0) && (
                      <>
                        {taxDetails.regularDiscountAmount > 0 && (
                          <div className="flex justify-between items-center text-green-600">
                            <span>Discount ({taxDetails.discountSettings.percentage}%):</span>
                            <span>- ₹{taxDetails.regularDiscountAmount.toLocaleString('en-IN')}</span>
                          </div>
                        )}
                        {taxDetails.volumeDiscountAmount > 0 && (
                          <div className="flex justify-between items-center text-green-600">
                            <span>Volume Discount {taxDetails.appliedVolumeDiscount}:</span>
                            <span>- ₹{taxDetails.volumeDiscountAmount.toLocaleString('en-IN')}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center font-medium border-b pb-2">
                          <span>After Discount:</span>
                          <span>₹{taxDetails.afterDiscount.toLocaleString('en-IN')}</span>
                        </div>
                      </>
                    )}

                    {quotationCharges.igst > 0 ? (
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">IGST ({quotationCharges.igst}%):</span>
                        <span className="font-medium">₹{Math.round(taxDetails.igstAmount).toLocaleString('en-IN')}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">CGST ({quotationCharges.cgst}%):</span>
                          <span className="font-medium">₹{Math.round(taxDetails.cgstAmount).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">SGST ({quotationCharges.sgst}%):</span>
                          <span className="font-medium">₹{Math.round(taxDetails.sgstAmount).toLocaleString('en-IN')}</span>
                        </div>
                      </>
                    )}

                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Packaging charges:</span>
                      <span className="font-medium">₹{quotationCharges.packagingCharges.toLocaleString('en-IN')}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Courier charges:</span>
                      <span className="font-medium">₹{quotationCharges.courierCharges.toLocaleString('en-IN')}</span>
                    </div>

                    <div className="border-t pt-3">
                      <div className="flex justify-between items-center text-lg font-bold">
                        <span>Grand Total:</span>
                        <span className="text-[#2563eb]">₹{Math.round(taxDetails.grandTotal).toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions & Tax Settings */}
                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Tax Settings</h4>

                  <div className="space-y-3">
                    <div className="flex items-center space-x-2">
                      <input
                        type="radio"
                        id="intraState"
                        name="taxType"
                        checked={quotationCharges.igst === 0}
                        onChange={() => setQuotationCharges(prev => ({ ...prev, igst: 0 }))}
                      />
                      <Label htmlFor="intraState">Intra-state (CGST + SGST)</Label>
                    </div>

                    <div className="flex items-center space-x-2">
                      <input
                        type="radio"
                        id="interState"
                        name="taxType"
                        checked={quotationCharges.igst > 0}
                        onChange={() => setQuotationCharges(prev => ({ ...prev, igst: 18 }))}
                      />
                      <Label htmlFor="interState">Inter-state (IGST)</Label>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4 border-t">
                    <QuotationGenerator
                      quotationData={{
                        files: uploadedFiles,
                        clientInfo,
                        charges: quotationCharges,
                        totalCost,
                        taxDetails: (() => {
                          const subtotal = totalCost;
                          const cgstAmount = quotationCharges.igst > 0 ? 0 : (subtotal * quotationCharges.cgst) / 100;
                          const sgstAmount = quotationCharges.igst > 0 ? 0 : (subtotal * quotationCharges.sgst) / 100;
                          const igstAmount = quotationCharges.igst > 0 ? (subtotal * quotationCharges.igst) / 100 : 0;
                          const totalTax = cgstAmount + sgstAmount + igstAmount;
                          const totalAfterTax = subtotal + totalTax;
                          const grandTotal = totalAfterTax + quotationCharges.packagingCharges + quotationCharges.courierCharges;
                          return {
                            subtotal,
                            cgstAmount,
                            sgstAmount,
                            igstAmount,
                            totalTax,
                            grandTotal
                          };
                        })()
                      }}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
