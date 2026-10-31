
'use client';

import { useEffect, useState } from 'react';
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
import { Download, FileText, Printer, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { PatientReport, Patient, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parse } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';

export default function ReceptionistReportsPage() {
  const [allPatientReports, setAllPatientReports] = useState<PatientReport[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { toast } = useToast();
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  useEffect(() => {
    const unsubReports = onSnapshot(query(collection(db, 'patientreport')), (snapshot) => {
        setAllPatientReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PatientReport)))
    });
     const unsubPatients = onSnapshot(query(collection(db, 'patient')), (snapshot) => {
        setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)))
    });
     const unsubDoctors = onSnapshot(query(collection(db, 'doctor')), (snapshot) => {
        setDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)))
        setLoading(false);
    }, (error) => {
        toast({title: "Error", description: "Failed to fetch data", variant: "destructive"})
        setLoading(false);
    });

    return () => {
        unsubReports();
        unsubPatients();
        unsubDoctors();
    }

  }, [toast]);
  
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
                    <p style="margin: 4px 0; font-size: 11px;"><strong>Name:</strong> ${patient?.name || ''}</p>
                    <p style="margin: 4px 0; font-size: 11px;"><strong>Patient ID:</strong> ${patient?.uniqueId || 'N/A'}</p>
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
  }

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
  
  const handlePrintOrView = (report: PatientReport, patient: Patient | undefined, doctor: Doctor | undefined, isPrint: boolean) => {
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
        if (isPrint) {
            setTimeout(() => {
                printWindow.print();
                printWindow.close();
            }, 250);
        }
      }
  }
  
  const filteredReports = allPatientReports.filter(report => {
    const patient = patients.find(p => p.id === report.patientId);
    const dateMatch = !filterDate || report.submittedDate === filterDate;
    const searchMatch = !searchQuery || patient?.name.toLowerCase().includes(searchQuery.toLowerCase());
    return dateMatch && searchMatch;
  }).sort((a, b) => new Date(b.submittedDate).getTime() - new Date(a.submittedDate).getTime());

  const totalPages = Math.ceil(filteredReports.length / itemsPerPage);
  const paginatedReports = filteredReports.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );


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
           <div className="flex justify-between items-center">
            <div>
                <CardTitle>Patient Reports</CardTitle>
                <CardDescription>
                    View and manage all patient reports submitted by doctors.
                </CardDescription>
            </div>
            <div className="flex items-center gap-2">
                 <Input
                    placeholder="Search by patient name..."
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                    className="w-[200px]"
                />
                <Input
                    type="date"
                    value={filterDate}
                    onChange={(e) => { setFilterDate(e.target.value); setCurrentPage(1); }}
                    className="w-[180px]"
                />
                <Button variant="outline" onClick={() => { setFilterDate(''); setSearchQuery(''); setCurrentPage(1); }}>Clear Filters</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sr. No.</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Report Title</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedReports.map((report, index) => {
                const patient = patients.find((p) => p.id === report.patientId);
                const doctor = doctors.find((d) => d.id === report.doctorId);
                const displayIndex = ((currentPage - 1) * itemsPerPage) + index + 1;
                return (
                  <TableRow key={report.id}>
                    <TableCell>{displayIndex}</TableCell>
                    <TableCell>{report.submittedDate}</TableCell>
                    <TableCell className="font-medium">{patient?.name}</TableCell>
                    <TableCell>{doctor?.name}</TableCell>
                    <TableCell className="flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" /> {report.title}</TableCell>                    
                    <TableCell className="text-right space-x-2">
                       <Button variant="outline" size="sm" onClick={() => handlePrintOrView(report, patient, doctor, false)}>
                        <Eye className="mr-2 h-4 w-4" />
                        View
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleDownloadPdf(report, patient, doctor)}>
                        <Download className="mr-2 h-4 w-4" />
                        Download
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handlePrintOrView(report, patient, doctor, true)}>
                        <Printer className="mr-2 h-4 w-4" />
                        Print
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
               {paginatedReports.length === 0 && (
                 <TableRow>
                    <TableCell colSpan={6} className="text-center h-24">No reports found for this filter.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {/* Pagination UI */}
          <div className="flex items-center justify-between space-x-2 py-4">
              <div className="text-sm text-muted-foreground">
                  Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredReports.length)} of {filteredReports.length} entries
              </div>
              <div className="flex items-center space-x-2">
                  <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                  >
                      <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                  </Button>
                  <div className="text-sm font-medium">Page {currentPage} of {totalPages || 1}</div>
                  <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages || totalPages === 0}
                  >
                      Next <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
              </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
