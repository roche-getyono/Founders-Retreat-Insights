"use client";

import React, { useState, useEffect, useRef } from 'react';
import { UploadCloud, Users, BarChart3, Eye, HeartHandshake, Briefcase } from 'lucide-react';

interface DashboardData {
  totalReach: number;
  totalImpressions: number;
  totalInteractions: number;
  totalFoundersReached: number;
  totalVCsReached: number;
  uploadsCount: number;
}

export default function Home() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchDashboardData = async () => {
    try {
      const res = await fetch('/api/upload');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error("Failed to fetch data:", e);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await uploadFile(file);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      await uploadFile(file);
    }
  };

  const uploadFile = async (file: File) => {
    if (!file.name.endsWith('.xlsx')) {
      alert("Please upload a standard LinkedIn Analytics .xlsx file");
      return;
    }
    
    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const updatedData = await res.json();
        setData(updatedData);
      } else {
        alert("Error parsing file.");
      }
    } catch (e) {
      console.error(e);
      alert("Failed to upload.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  return (
    <div className="container">
      <div className="dashboard-layout">
        
        {/* Left Side: Header & Upload */}
        <div className="left-panel">
          <header className="header">
            <div className="badge">LIVE DASHBOARD</div>
            <h1>Retreat Impact</h1>
            <p>Aggregate insights and analytics from the founders' retreat LinkedIn campaign.</p>
          </header>

          <div 
            className={`upload-section ${isDragging ? 'drag-active' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !isUploading && fileInputRef.current?.click()}
          >
            {isUploading ? (
              <div className="upload-content">
                <div className="loading-spinner"></div>
                <div className="upload-text">Crunching numbers...</div>
              </div>
            ) : (
              <div className="upload-content">
                <UploadCloud className="upload-icon" />
                <div className="upload-text">Upload .xlsx Analytics</div>
                <div className="upload-subtext">Drag & drop your LinkedIn export</div>
              </div>
            )}
            <input 
              type="file" 
              className="hidden-input" 
              accept=".xlsx"
              ref={fileInputRef}
              onChange={handleFileChange}
            />
          </div>

          {data && data.uploadsCount > 0 && (
            <div className="stats-footer">
              <span className="pulse-dot"></span>
              Data aggregated from {data.uploadsCount} upload{data.uploadsCount !== 1 ? 's' : ''}.
            </div>
          )}
        </div>

        {/* Right Side: Metrics Grid */}
        <div className="right-panel">
          <div className="dashboard-grid">
            <MetricCard 
              title="Total Reach" 
              value={data ? formatNumber(data.totalReach) : '0'} 
              icon={<Users className="metric-icon" color="#3b82f6" />} 
              gradient="blue-gradient"
            />
            <MetricCard 
              title="Impressions" 
              value={data ? formatNumber(data.totalImpressions) : '0'} 
              icon={<Eye className="metric-icon" color="#8b5cf6" />} 
              gradient="purple-gradient"
            />
            <MetricCard 
              title="Interactions" 
              value={data ? formatNumber(data.totalInteractions) : '0'} 
              icon={<HeartHandshake className="metric-icon" color="#ec4899" />} 
              gradient="pink-gradient"
            />
            <MetricCard 
              title="Founders Reached" 
              value={data ? formatNumber(data.totalFoundersReached) : '0'} 
              icon={<Briefcase className="metric-icon" color="#10b981" />} 
              gradient="green-gradient"
            />
            <MetricCard 
              title="VCs Reached" 
              value={data ? formatNumber(data.totalVCsReached) : '0'} 
              icon={<BarChart3 className="metric-icon" color="#f59e0b" />} 
              gradient="yellow-gradient"
            />
          </div>
        </div>

      </div>
    </div>
  );
}

function MetricCard({ title, value, icon, gradient }: { title: string, value: string, icon: React.ReactNode, gradient: string }) {
  return (
    <div className={`metric-card ${gradient}`}>
      <div className="metric-header">
        <div className="metric-icon-wrapper">
          {icon}
        </div>
        <div className="metric-title">{title}</div>
      </div>
      <div className="metric-value">{value}</div>
    </div>
  );
}
