
'use client';

import { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, PatientReport } from '@/lib/types';
import { useToast } from "@/hooks/use-toast";

export default function DataExportPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [reports, setReports] = useState<PatientReport[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const unsubPatients = onSnapshot(query(collection(db, 'patient')), (snapshot) => {
        setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
    });

    const unsubReports = onSnapshot(query(collection(db, 'patientreport')), (snapshot) => {
        setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PatientReport)));
        setLoading(false);
    }, (error) => {
        toast({ title: 'Error', description: 'Could not fetch reports.', variant: 'destructive' });
        setLoading(false);
    });

    return () => {
        unsubPatients();
        unsubReports();
    }
  }, [toast]);

  const handleExportData = () => {
    setIsExporting(true);
    try {
        const dataToExport = reports.map(report => {
            const patient = patients.find(p => p.id === report.patientId);
            return {
                patientName: patient?.name || 'N/A',
                patientPhone: patient?.phone || 'N/A',
                patientAge: patient?.age || 'N/A',
                patientGender: patient?.gender || 'N/A',
                reportDate: report.submittedDate,
                complaintAndHistory: report.complaintNextPastHistory?.replace(/\n/g, ' ') || '',
            };
        });

        const csvContent = [
            '"Patient Name","Phone","Age","Gender","Report Date","Complaint and Past History"',
            ...dataToExport.map(item => 
                `"${item.patientName}","${item.patientPhone}","${item.patientAge}","${item.patientGender}","${item.reportDate}","${item.complaintAndHistory}"`
            )
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `patient_history_export_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        toast({ title: "Success", description: "Patient history data has been exported." });

    } catch (error) {
        console.error("Export error:", error);
        toast({ title: "Error", description: "Failed to export data.", variant: "destructive" });
    } finally {
        setIsExporting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Data Export</CardTitle>
        <CardDescription>
          Export various data sets from the clinic application as CSV files.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4 p-4 border rounded-lg">
            <div className='flex-grow'>
                <h3 className="font-semibold">Patient History Export</h3>
                <p className="text-sm text-muted-foreground">
                    Exports a CSV file containing patient details and their complete "Complaint & Past History" from every report.
                </p>
            </div>
            <Button onClick={handleExportData} disabled={isExporting || loading}>
                <Download className="mr-2 h-4 w-4" />
                {isExporting ? 'Exporting...' : 'Export Patient History'}
            </Button>
        </div>
      </CardContent>
    </Card>
  );
}
