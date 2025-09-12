export async function generateThumbnail(file: File): Promise<string> {
  return new Promise((resolve) => {
    try {
      const fileExtension = file.name.split(".").pop()?.toLowerCase() || "";
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
        );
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
      const centerX = 100,
        centerY = 90;
      let primaryColor = "#2563eb",
        secondaryColor = "#1d4ed8",
        shadowColor = "#94a3b8",
        fileTypeLabel = "";
      switch (fileExtension) {
        case "stl":
          primaryColor = "#059669";
          secondaryColor = "#047857";
          shadowColor = "#6b7280";
          fileTypeLabel = "STL";
          break;
        case "step":
        case "stp":
          primaryColor = "#dc2626";
          secondaryColor = "#b91c1c";
          shadowColor = "#6b7280";
          fileTypeLabel = "STEP";
          break;
        case "iges":
        case "igs":
          primaryColor = "#7c3aed";
          secondaryColor = "#6d28d9";
          shadowColor = "#6b7280";
          fileTypeLabel = "IGES";
          break;
        case "sldprt":
          primaryColor = "#ea580c";
          secondaryColor = "#c2410c";
          shadowColor = "#6b7280";
          fileTypeLabel = "SLDPRT";
          break;
        case "obj":
          primaryColor = "#0891b2";
          secondaryColor = "#0e7490";
          shadowColor = "#6b7280";
          fileTypeLabel = "OBJ";
          break;
        default:
          fileTypeLabel = fileExtension.toUpperCase();
      }
      const size = 45;
      ctx.fillStyle = shadowColor;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(centerX - size + 8, centerY + 8, size * 2, size);
      ctx.globalAlpha = 1;
      ctx.fillStyle = shadowColor;
      ctx.fillRect(centerX - size + 15, centerY - 15, size * 1.5, size);
      ctx.fillStyle = secondaryColor;
      ctx.beginPath();
      ctx.moveTo(centerX - size, centerY);
      ctx.lineTo(centerX - size + 15, centerY - 15);
      ctx.lineTo(centerX - size + 15, centerY - 15 + size);
      ctx.lineTo(centerX - size, centerY + size);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primaryColor;
      ctx.fillRect(centerX - size, centerY, size * 1.5, size);
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(centerX - size, centerY);
      ctx.lineTo(centerX - size + 15, centerY - 15);
      ctx.lineTo(centerX - size + 15 + size * 1.5, centerY - 15);
      ctx.lineTo(centerX - size + size * 1.5, centerY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.7;
      for (let i = 1; i < 3; i++) {
        const x = centerX - size + (size * 1.5 * i) / 3;
        ctx.beginPath();
        ctx.moveTo(x, centerY);
        ctx.lineTo(x, centerY + size);
        ctx.stroke();
      }
      for (let i = 1; i < 3; i++) {
        const y = centerY + (size * i) / 3;
        ctx.beginPath();
        ctx.moveTo(centerX - size, y);
        ctx.lineTo(centerX - size + size * 1.5, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#374151";
      ctx.font = "bold 14px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(fileTypeLabel, centerX, centerY + size + 25);
      const fileSizeMB = (file.size / 1024 / 1024).toFixed(1);
      ctx.fillStyle = "#6b7280";
      ctx.font = "10px 'Segoe UI', sans-serif";
      ctx.fillText(`${fileSizeMB} MB`, centerX, centerY + size + 40);
      ctx.fillStyle = primaryColor;
      ctx.font = "bold 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("3D", 10, 20);
      resolve(canvas.toDataURL("image/png"));
    } catch {
      resolve(
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      );
    }
  });
}
