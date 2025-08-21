import { useRef, useEffect, useCallback } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { OrbitControls, Html, useProgress } from '@react-three/drei';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';

interface ThreeDViewerProps {
  fileUrl: string;
  fileName: string;
  className?: string;
  isPreview?: boolean;
}

function Loader() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div className="text-white text-center">
        <div className="mb-2">Loading 3D model...</div>
        <div className="w-32 h-2 bg-gray-300 rounded">
          <div 
            className="h-full bg-blue-500 rounded transition-all duration-300" 
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </Html>
  );
}

function Model({ fileUrl, fileName }: { fileUrl: string; fileName: string }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const fileExtension = fileName.split('.').pop()?.toLowerCase();

  // Load different file types
  const loadModel = useCallback(async () => {
    try {
      if (fileExtension === 'stl') {
        const loader = new STLLoader();
        const geometry = await new Promise<THREE.BufferGeometry>((resolve, reject) => {
          loader.load(fileUrl, resolve, undefined, reject);
        });
        
        if (meshRef.current) {
          meshRef.current.geometry = geometry;
          
          // Center and scale the model
          geometry.computeBoundingBox();
          const box = geometry.boundingBox;
          if (box) {
            const center = box.getCenter(new THREE.Vector3());
            geometry.translate(-center.x, -center.y, -center.z);
            
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = 2 / maxDim;
            geometry.scale(scale, scale, scale);
          }
        }
      } else if (fileExtension === 'gltf' || fileExtension === 'glb') {
        const loader = new GLTFLoader();
        const gltf = await new Promise<any>((resolve, reject) => {
          loader.load(fileUrl, resolve, undefined, reject);
        });
        
        // Handle GLTF scene
        if (meshRef.current && gltf.scene) {
          // Clear existing children
          while (meshRef.current.children.length > 0) {
            meshRef.current.remove(meshRef.current.children[0]);
          }
          meshRef.current.add(gltf.scene);
          
          // Center and scale
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const center = box.getCenter(new THREE.Vector3());
          gltf.scene.position.sub(center);
          
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          const scale = 2 / maxDim;
          gltf.scene.scale.setScalar(scale);
        }
      }
    } catch (error) {
      console.error('Error loading 3D model:', error);
    }
  }, [fileUrl, fileName, fileExtension]);

  useEffect(() => {
    loadModel();
  }, [loadModel]);

  // Rotate the model slowly
  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.5;
    }
  });

  return (
    <mesh ref={meshRef}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#2563eb" />
    </mesh>
  );
}

export default function ThreeDViewer({ fileUrl, fileName, className, isPreview = false }: ThreeDViewerProps) {
  const supportedFormats = ['stl', 'gltf', 'glb'];
  const fileExtension = fileName.split('.').pop()?.toLowerCase();
  const isSupported = supportedFormats.includes(fileExtension || '');

  if (!isSupported) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 ${className}`}>
        <div className="text-center p-4">
          <div className="text-4xl mb-2">📄</div>
          <div className="text-sm text-gray-600">{fileExtension?.toUpperCase()}</div>
          <div className="text-xs text-gray-500 mt-1">Preview not available</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-gray-900 ${className}`}>
      <Canvas camera={{ position: [5, 5, 5], fov: 50 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 10, 5]} intensity={0.8} />
        <directionalLight position={[-10, -10, -5]} intensity={0.4} />
        
        <Model fileUrl={fileUrl} fileName={fileName} />
        
        {!isPreview && (
          <OrbitControls 
            enableDamping 
            dampingFactor={0.05}
            minDistance={1}
            maxDistance={10}
            enablePan={true}
            enableZoom={true}
            enableRotate={true}
          />
        )}
      </Canvas>
    </div>
  );
}
