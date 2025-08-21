import { promises as fs } from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface ConversionResult {
  success: boolean;
  gltfPath?: string;
  originalPath: string;
  error?: string;
}

class CADConversionService {
  private uploadsDir: string;
  private convertedDir: string;

  constructor() {
    this.uploadsDir = path.join(process.cwd(), 'uploads');
    this.convertedDir = path.join(process.cwd(), 'uploads', 'converted');
    this.ensureDirectories();
  }

  private async ensureDirectories() {
    try {
      await fs.mkdir(this.uploadsDir, { recursive: true });
      await fs.mkdir(this.convertedDir, { recursive: true });
    } catch (error) {
      console.error('Error creating directories:', error);
    }
  }

  async convertToGLTF(originalFilePath: string, originalFileName: string): Promise<ConversionResult> {
    const fileExtension = path.extname(originalFileName).toLowerCase();
    const baseName = path.basename(originalFileName, fileExtension);
    const gltfFileName = `${baseName}_${Date.now()}.gltf`;
    const gltfPath = path.join(this.convertedDir, gltfFileName);

    try {
      // Check if file exists
      await fs.access(originalFilePath);

      // For now, we'll implement a basic conversion using FreeCAD (if available)
      // In production, you might want to use other tools like:
      // - FreeCAD
      // - OpenCASCADE
      // - Assimp
      // - Online conversion services

      if (this.isSupportedCADFormat(fileExtension)) {
        // Try converting with FreeCAD if available
        const converted = await this.convertWithFreeCAD(originalFilePath, gltfPath, fileExtension);
        if (converted) {
          return {
            success: true,
            gltfPath: gltfPath,
            originalPath: originalFilePath
          };
        }
      }

      // If conversion fails or format not supported, return error
      return {
        success: false,
        originalPath: originalFilePath,
        error: `Conversion not supported for ${fileExtension} format`
      };

    } catch (error) {
      console.error('CAD conversion error:', error);
      return {
        success: false,
        originalPath: originalFilePath,
        error: error instanceof Error ? error.message : 'Unknown conversion error'
      };
    }
  }

  private isSupportedCADFormat(extension: string): boolean {
    const supportedFormats = ['.step', '.stp', '.iges', '.igs', '.sldprt', '.dwg', '.dxf'];
    return supportedFormats.includes(extension.toLowerCase());
  }

  private async convertWithFreeCAD(inputPath: string, outputPath: string, extension: string): Promise<boolean> {
    try {
      // Create a Python script for FreeCAD conversion
      const pythonScript = `
import FreeCAD
import Mesh
import Part

# Open the CAD file
try:
    if "${extension}" in [".step", ".stp"]:
        Part.insert("${inputPath}", "Unnamed")
    elif "${extension}" in [".iges", ".igs"]:
        Part.insert("${inputPath}", "Unnamed")
    else:
        print("Unsupported format")
        exit(1)

    # Get the document
    doc = FreeCAD.ActiveDocument
    if not doc:
        print("No document loaded")
        exit(1)
    
    # Get all objects and create mesh
    objs = doc.Objects
    if not objs:
        print("No objects in document")
        exit(1)
    
    # Create mesh from the first shape object
    for obj in objs:
        if hasattr(obj, 'Shape'):
            mesh = Mesh.Mesh(obj.Shape.tessellate(0.1))
            mesh.write("${outputPath.replace('.gltf', '.stl')}")
            break
    
    doc.close()
    print("Conversion successful")
    
except Exception as e:
    print(f"Conversion failed: {e}")
    exit(1)
`;

      const scriptPath = path.join(this.convertedDir, `convert_${Date.now()}.py`);
      await fs.writeFile(scriptPath, pythonScript);

      // Try to run FreeCAD
      try {
        await execAsync(`freecad --console --run="${scriptPath}"`);
        
        // If STL was created, we'll use it directly (for now)
        // In a full implementation, you'd convert STL to GLTF
        const stlPath = outputPath.replace('.gltf', '.stl');
        await fs.access(stlPath);
        
        // Clean up script
        await fs.unlink(scriptPath);
        
        return true;
      } catch (execError) {
        console.log('FreeCAD not available or conversion failed:', execError);
        // Clean up script
        try {
          await fs.unlink(scriptPath);
        } catch {}
        return false;
      }

    } catch (error) {
      console.error('FreeCAD conversion setup error:', error);
      return false;
    }
  }

  async getConvertedFilePath(originalFileName: string): Promise<string | null> {
    const baseName = path.basename(originalFileName, path.extname(originalFileName));
    const files = await fs.readdir(this.convertedDir);
    
    const convertedFile = files.find(file => file.startsWith(baseName) && file.endsWith('.gltf'));
    
    if (convertedFile) {
      return path.join(this.convertedDir, convertedFile);
    }
    
    return null;
  }

  async cleanup(filePath: string) {
    try {
      await fs.unlink(filePath);
    } catch (error) {
      console.error('Error cleaning up file:', error);
    }
  }
}

export const cadConversionService = new CADConversionService();
