'use client';

import { useEffect, useState, useRef } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Download, FileText } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { PatientReport, Patient, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

export default function ReportsPage() {
  const [patientReports, setPatientReports] = useState<PatientReport[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const reportRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    const fetchData = async () => {
      try {
        const [reportsSnapshot, patientsSnapshot, doctorsSnapshot] = await Promise.all([
          getDocs(collection(db, 'patientreport')),
          getDocs(collection(db, 'patient')),
          getDocs(collection(db, 'doctor')),
        ]);

        setPatientReports(
          reportsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as PatientReport))
        );
        setPatients(
          patientsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Patient))
        );
        setDoctors(
          doctorsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Doctor))
        );
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleDownloadPdf = async (report: PatientReport, patient: Patient | undefined, doctor: Doctor | undefined) => {
    const content = `
      <h1>Patient Report</h1>
      <h2>${report.title}</h2>
      <p><strong>Date:</strong> ${report.submittedDate}</p>
      <hr />
      <h3>Patient Details</h3>
      <p><strong>Name:</strong> ${patient?.name || 'N/A'}</p>
      <p><strong>Age:</strong> ${patient?.age || 'N/A'}</p>
      <p><strong>Gender:</strong> ${patient?.gender || 'N/A'}</p>
      <hr />
      <h3>Doctor Details</h3>
      <p><strong>Name:</strong> ${doctor?.name || 'N/A'}</p>
      <p><strong>Specialization:</strong> ${doctor?.specialization || 'N/A'}</p>
      <hr />
      <h3>Report Details</h3>
      <p>${report.details}</p>
    `;

    const reportElement = document.createElement('div');
    reportElement.innerHTML = content;
    reportElement.style.padding = '20px';
    reportElement.style.fontFamily = 'Arial';
    reportElement.style.color = 'black';
    document.body.appendChild(reportElement);

    const canvas = await html2canvas(reportElement);
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF();
    const imgProps= pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(`report-${report.id}.pdf`);
    document.body.removeChild(reportElement);
  };

  if (loading) {
    return (
        <Card>
            <CardHeader>
                <Skeleton className="h-8 w-1/4" />
                <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                </div>
            </CardContent>
        </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Patient Reports</CardTitle>
          <CardDescription>
            View and manage all patient reports submitted by doctors.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Report Title</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patientReports.map((report) => {
                const patient = patients.find((p) => p.id === report.patientId);
                const doctor = doctors.find((d) => d.id === report.doctorId);
                return (
                  <TableRow key={report.id}>
                    <TableCell>{report.submittedDate}</TableCell>
                    <TableCell className="font-medium">{patient?.name}</TableCell>
                    <TableCell>{doctor?.name}</TableCell>
                    <TableCell className="flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" /> {report.title}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => handleDownloadPdf(report, patient, doctor)}>
                        <Download className="mr-2 h-4 w-4" />
                        View/Download
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
