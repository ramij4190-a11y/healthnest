
'use client';

import { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, FileText, Printer, PlusCircle, Edit } from 'lucide-react';
import { doc, getDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, Appointment, PatientReport, Doctor, Medicine } from '@/lib/types';
import { notFound, useParams } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parse } from 'date-fns';
import Link from 'next/link';
import { ReportFormDialog } from './_components/report-form-dialog';


export default function PatientDetailPage() {
  const params = useParams();
  const patientId = params.id as string;
  const [loggedInDoctorId, setLoggedInDoctorId] = useState<string | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [patientAppointments, setPatientAppointments] = useState<Appointment[]>([]);
  const [patientReports, setPatientReports] = useState<PatientReport[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [isReportFormOpen, setIsReportFormOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState<PatientReport | null>(null);
  const { toast } = useToast();

   useEffect(() => {
    if(typeof window !== 'undefined') {
        setLoggedInDoctorId(localStorage.getItem('loggedInDoctorId'));
    }
  }, []);

  const fetchPatientData = async () => {
    if (!patientId) return;
    setLoading(true);
    try {
      const patientDocRef = doc(db, 'patient', patientId);
      const patientDoc = await getDoc(patientDocRef);

      if (patientDoc.exists()) {
        const patientData = { id: patientDoc.id, ...patientDoc.data() } as Patient;
        setPatient(patientData);
        
        const [appointmentsSnapshot, reportsSnapshot, doctorsSnapshot, medicinesSnapshot] = await Promise.all([
          getDocs(query(collection(db, 'appointment'), where('patientId', '==', patientId))),
          getDocs(query(collection(db, 'patientreport'), where('patientId', '==', patientId))),
          getDocs(collection(db, 'doctor')),
          getDocs(collection(db, 'medicines')),
        ]);

        setPatientAppointments(appointmentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));
        setPatientReports(reportsSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as PatientReport)).sort((a, b) => new Date(b.submittedDate).getTime() - new Date(a.submittedDate).getTime()));
        setDoctors(doctorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)));
        setMedicines(medicinesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Medicine)));

      } else {
        notFound();
      }
    } catch (error) {
      console.error("Error fetching patient data:", error);
      toast({
        title: 'Error',
        description: 'Failed to fetch patient data.',
        variant: 'destructive',
      });
      notFound();
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    fetchPatientData();
  }, [patientId, toast]);

  const handleCreateReportClick = () => {
    setSelectedReport(null);
    setIsReportFormOpen(true);
  };

  const handleEditReportClick = (report: PatientReport) => {
    setSelectedReport(report);
    setIsReportFormOpen(true);
  };

  const getReportHtmlContent = (report: PatientReport, patient: Patient | undefined, doctor: Doctor | undefined) => {
    const reportDate = report.submittedDate ? format(parse(report.submittedDate, 'yyyy-MM-dd', new Date()), 'dd-MM-yyyy') : '';
    
    let prescriptionsHtml = '';
    if (report.prescriptions && report.prescriptions.length > 0) {
        prescriptionsHtml = `
            <div style="margin-bottom: 5px;">
              <h3 style="font-size: 12px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Advice</h3>
              <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
                  <thead>
                      <tr style="background-color: #f2f2f2;">
                          <th style="padding: 3px; border: 1px solid #999; text-align: left; min-width: 100px;">Medicine</th>
                          <th style="padding: 3px; border: 1px solid #999; text-align: left;">Dose</th>
                          <th style="padding: 3px; border: 1px solid #999; text-align: left;">When</th>
                          <th style="padding: 3px; border: 1px solid #999; text-align: left;">Frequency</th>
                          <th style="padding: 3px; border: 1px solid #999; text-align: left;">Duration</th>
                          <th style="padding: 3px; border: 1px solid #999; text-align: left; min-width: 100px;">Note</th>
                      </tr>
                  </thead>
                  <tbody>
                      ${report.prescriptions.map(p => `
                          <tr>
                              <td style="padding: 3px; border: 1px solid #999;">${p.medicine || ''}</td>
                              <td style="padding: 3px; border: 1px solid #999;">${p.dose || ''}</td>
                              <td style="padding: 3px; border: 1px solid #999;">${p.when || ''}</td>
                              <td style="padding: 3px; border: 1px solid #999;">${p.frequently || ''}</td>
                              <td style="padding: 3px; border: 1px solid #999;">${p.duration || ''}</td>
                              <td style="padding: 3px; border: 1px solid #999;">${p.note || ''}</td>
                          </tr>
                      `).join('')}
                  </tbody>
              </table>
            </div>
        `;
    }

    return `
      <div style="font-family: Arial, sans-serif; color: black; width: 210mm; height: 297mm; margin: auto; background: white; display: flex; flex-direction: column;">
        <div style="height: 190px; width: 100%; flex-shrink: 0;"></div>
        <div style="flex-grow: 1; padding: 0 20px;">
            <div style="text-align: right; font-size: 11px; margin-bottom: 20px;">
                <strong>Date:</strong> ${reportDate}
            </div>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tbody>
                <tr>
                  <td style="vertical-align: top; padding-right: 10px; width: 50%;">
                    <h3 style="color: #333; font-size: 12px; margin: 0 0 5px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Doctor Details</h3>
                    <p style="margin: 4px 0; font-size: 14px; font-weight: bold; color: hsl(var(--primary));">
                      ${doctor?.name || ''}
                    </p>
                    <p style="margin: 4px 0; font-size: 11px; white-space: pre-wrap;">${doctor?.specialization || ''}</p>
                  </td>
                  <td style="vertical-align: top; padding-left: 10px; width: 50%;">
                    <h3 style="color: #333; font-size: 12px; margin: 0 0 5px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Patient Details</h3>
                    <p style="margin: 4px 0; font-size: 11px;"><strong>Name:</strong> ${patient?.name || ''} (ID: ${patient?.uniqueId || 'N/A'})</p>
                    <p style="margin: 4px 0; font-size: 11px;"><strong>Age:</strong> ${patient?.age || ''}</p>
                    <p style="margin: 4px 0; font-size: 11px;"><strong>Gender:</strong> ${patient?.gender || ''}</p>
                    <p style="margin: 4px 0; font-size: 11px;"><strong>Phone:</strong> ${patient?.phone || ''}</p>
                    <p style="margin: 4px 0; font-size: 11px;"><strong>City:</strong> ${patient?.city || ''}</p>
                  </td>
                </tr>
              </tbody>
            </table>

            <div style="margin-bottom: 5px;">
              <h3 style="font-size: 12px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Vitals</h3>
              <table style="width: 100%; font-size: 11px;">
                <tr>
                  <td style="padding: 3px 0;"><strong>BP:</strong> ${report.bp || ''}</td>
                  <td style="padding: 3px 0;"><strong>HR:</strong> ${report.hr || ''}</td>
                  <td style="padding: 3px 0;"><strong>SpO2:</strong> ${report.spo2 || ''}</td>
                  <td style="padding: 3px 0;"><strong>Weight:</strong> ${patient?.weight ? `${patient.weight} kg` : ''}</td>
                  <td style="padding: 3px 0;"><strong>Age:</strong> ${patient?.age ? `${patient.age} yrs` : ''}</td>
                </tr>
              </table>
            </div>
            
            <div style="margin-bottom: 5px;">
              <h3 style="font-size: 12px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Chief Complaint & General Examination</h3>
              <div style="white-space: pre-wrap; font-size: 11px; line-height: 1.5;">${report.chiefComplaint || ''}</div>
            </div>

            ${report.complaintNextPastHistory ? `
            <div style="margin-bottom: 5px;">
              <h3 style="font-size: 12px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Complaint Next & Past History</h3>
              <div style="white-space: pre-wrap; font-size: 11px; line-height: 1.5;">${report.complaintNextPastHistory}</div>
            </div>
            ` : ''}

            ${prescriptionsHtml}
            
            ${report.followUpDays ? `
            <div style="margin-bottom: 5px;">
              <h3 style="font-size: 12px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Next Follow-up</h3>
              <p style="font-size: 11px;">After ${report.followUpDays} days</p>
            </div>
            ` : ''}

            ${report.referredTo ? `
            <div style="margin-bottom: 5px;">
              <h3 style="font-size: 12px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Referred To</h3>
              <p style="font-size: 11px;">${report.referredTo}</p>
            </div>
            ` : ''}
            
            ${report.investigation ? `
            <div style="margin-bottom: 5px;">
              <h3 style="font-size: 12px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Investigation</h3>
              <div style="white-space: pre-wrap; font-size: 11px; line-height: 1.5;">${report.investigation}</div>
            </div>
            ` : ''}
        </div>
        <div style="height: 120px; width: 100%; flex-shrink: 0;"></div>
      </div>
    `;
  };

  const handleDownloadPdf = async (report: PatientReport, patient: Patient | undefined, doctor: Doctor | undefined) => {
    const content = getReportHtmlContent(report, patient, doctor);

    const reportElement = document.createElement('div');
    reportElement.innerHTML = content;
    document.body.appendChild(reportElement);

    const canvas = await html2canvas(reportElement.firstChild as HTMLElement, { scale: 2, width: 794, height: 1123 });
    const imgData = canvas.toDataURL('image/png');
    
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    
    pdf.save(`report-${patient?.name}-${report.submittedDate}.pdf`);
    document.body.removeChild(reportElement);
  };
  
  const handlePrint = (report: PatientReport, patient: Patient | undefined, doctor: Doctor | undefined) => {
      const content = getReportHtmlContent(report, patient, doctor);
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write('<html><head><title>Print Report</title>');
        printWindow.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
        printWindow.document.write('</head><body>');
        printWindow.document.write(content);
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 250);
      }
  }


  if (loading) {
    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-1 flex flex-col gap-6">
                <Card>
                    <CardHeader className="flex-row gap-4 items-center">
                        <Skeleton className="h-20 w-20 rounded-full" />
                        <div className="space-y-2">
                            <Skeleton className="h-6 w-32" />
                            <Skeleton className="h-4 w-24" />
                        </div>
                    </CardHeader>
                    <CardContent><Skeleton className="h-20 w-full" /></CardContent>
                </Card>
                <Card>
                    <CardHeader><Skeleton className="h-8 w-1/2" /></CardHeader>
                    <CardContent><Skeleton className="h-32 w-full" /></CardContent>
                </div>
            </div>
            <div className="lg:col-span-2 flex flex-col gap-6">
                <Card>
                    <CardHeader><Skeleton className="h-8 w-1/3" /><Skeleton className="h-4 w-2/3" /></CardHeader>
                    <CardContent className="space-y-6">
                        <Skeleton className="h-10 w-full" />
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader><Skeleton className="h-8 w-1/2" /></CardHeader>
                    <CardContent><Skeleton className="h-40 w-full" /></CardContent>
                </Card>
            </div>
        </div>
    )
  }

  if (!loggedInDoctorId) {
    return null;
  }

  if (!patient) {
    return notFound();
  }

  return (
    <>
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-1 flex flex-col gap-6">
        <Card>
          <CardHeader className="flex-row gap-4 items-center">
             <Avatar className="h-20 w-20 border">
                <AvatarImage src={patient.profile_image_url} alt={patient.name} data-ai-hint="person" />
                <AvatarFallback>{patient.name.charAt(0)}</AvatarFallback>
            </Avatar>
            <div>
                 <CardTitle className="text-2xl">{patient.name}</CardTitle>
                 <CardDescription>{patient.age} years old, {patient.gender}</CardDescription>
                 <p className="text-sm font-medium text-muted-foreground mt-1">ID: {patient.uniqueId}</p>
            </div>
          </CardHeader>
          <CardContent>
            <h3 className="font-semibold text-lg mb-2">Medical History</h3>
            <p className="text-muted-foreground">{patient.medicalHistory}</p>
          </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Appointment History</CardTitle>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Sr. No.</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {patientAppointments.map((app, index) => (
                            <TableRow key={app.id}>
                                <TableCell>{index + 1}</TableCell>
                                <TableCell>{app.appointmentDate}</TableCell>
                                <TableCell>
                                    <Badge variant={app.status === 'Completed' ? 'default' : app.status === 'Pending' ? 'secondary' : 'destructive'} className={app.status === 'Completed' ? 'bg-green-500/80 text-white' : ''}>{app.status}</Badge>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-2 flex flex-col gap-6">
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center">
                    <div>
                        <CardTitle>Patient Report History</CardTitle>
                        <CardDescription>View, edit, or create new reports for this patient.</CardDescription>
                    </div>
                    <Button onClick={handleCreateReportClick}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Create New Report
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Sr. No.</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Title</TableHead>
                            <TableHead>Doctor</TableHead>
                             <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {patientReports.map((report, index) => {
                          const doctor = doctors.find(d => d.id === report.doctorId);
                          return (
                            <TableRow key={report.id}>
                                <TableCell>{index + 1}</TableCell>
                                <TableCell>{report.submittedDate}</TableCell>
                                <TableCell className="font-medium flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" />{report.title}</TableCell>
                                <TableCell>{doctor?.name || ''}</TableCell>
                                <TableCell className="text-right space-x-2">
                                  <Button variant="outline" size="sm" onClick={() => handleEditReportClick(report)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit
                                  </Button>
                                  <Button variant="outline" size="sm" onClick={() => handleDownloadPdf(report, patient, doctor)}>
                                    <Download className="mr-2 h-4 w-4" />
                                    Download
                                  </Button>
                                  <Button variant="outline" size="sm" onClick={() => handlePrint(report, patient, doctor)}>
                                    <Printer className="mr-2 h-4 w-4" />
                                    Print
                                  </Button>
                                </TableCell>
                            </TableRow>
                          )
                        })}
                        {patientReports.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center">No reports have been submitted for this patient.</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      </div>
    </div>
    {isReportFormOpen && (
        <ReportFormDialog 
            isOpen={isReportFormOpen}
            onOpenChange={setIsReportFormOpen}
            report={selectedReport}
            patient={patient}
            doctorId={loggedInDoctorId!}
            doctors={doctors}
            medicines={medicines}
            onFormSubmit={fetchPatientData}
        />
    )}
    </>
  );
}
