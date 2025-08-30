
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
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { UploadCloud, Save, FileText, Download, Printer, PlusCircle, Trash2 } from 'lucide-react';
import { doc, getDoc, collection, getDocs, query, where, addDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, Appointment, PatientReport, Doctor, Prescription } from '@/lib/types';
import { notFound, useParams } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parse } from 'date-fns';
import Link from 'next/link';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import * as z from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const prescriptionSchema = z.object({
    medicine: z.string().min(1, "Required"),
    dose: z.string().optional(),
    when: z.string().optional(),
    frequently: z.string().optional(),
    duration: z.string().optional(),
    note: z.string().optional(),
});

const reportFormSchema = z.object({
    title: z.string().min(1, 'Report title is required.'),
    bp: z.string().optional(),
    hr: z.string().optional(),
    spo2: z.string().optional(),
    chiefComplaint: z.string().optional(),
    complaintNextPastHistory: z.string().optional(),
    prescriptions: z.array(prescriptionSchema).optional(),
    followUpDate: z.string().optional(),
    investigation: z.string().optional(),
});

type ReportFormValues = z.infer<typeof reportFormSchema>;


export default function PatientDetailPage() {
  const params = useParams();
  const patientId = params.id as string;
  const [loggedInDoctorId, setLoggedInDoctorId] = useState<string | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [patientAppointments, setPatientAppointments] = useState<Appointment[]>([]);
  const [patientReports, setPatientReports] = useState<PatientReport[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
        title: '',
        bp: '',
        hr: '',
        spo2: '',
        chiefComplaint: '',
        complaintNextPastHistory: '',
        prescriptions: [],
        followUpDate: '',
        investigation: '',
    },
  });
  
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "prescriptions",
  });


   useEffect(() => {
    const doctorId = localStorage.getItem('loggedInDoctorId');
    setLoggedInDoctorId(doctorId);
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
        
        const [appointmentsSnapshot, reportsSnapshot, doctorsSnapshot] = await Promise.all([
          getDocs(query(collection(db, 'appointment'), where('patientId', '==', patientId))),
          getDocs(query(collection(db, 'patientreport'), where('patientId', '==', patientId))),
          getDocs(collection(db, 'doctor'))
        ]);

        setPatientAppointments(appointmentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));
        setPatientReports(reportsSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as PatientReport)).sort((a, b) => new Date(b.submittedDate).getTime() - new Date(a.submittedDate).getTime()));
        setDoctors(doctorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)));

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

  const onSubmitReport = async (data: ReportFormValues) => {
    if (!loggedInDoctorId) {
        toast({ title: 'Error', description: 'You must be logged in to submit a report.', variant: 'destructive'});
        return;
    }
   
    try {
        await addDoc(collection(db, 'patientreport'), {
            ...data,
            patientId: patientId,
            doctorId: loggedInDoctorId,
            submittedDate: format(new Date(), 'yyyy-MM-dd'),
            attachmentUrl: '', 
        });
        toast({
            title: 'Success',
            description: 'New report has been submitted successfully.',
        });
        form.reset();
        fetchPatientData(); // Refresh reports
    } catch (error) {
        console.error("Error submitting report:", error);
        toast({
            title: 'Error',
            description: 'Failed to submit the new report.',
            variant: 'destructive',
        });
    }
  };

  const getReportHtmlContent = (report: PatientReport, patient: Patient | undefined, doctor: Doctor | undefined) => {
    const reportDate = report.submittedDate ? format(parse(report.submittedDate, 'yyyy-MM-dd', new Date()), 'dd-MM-yyyy') : 'N/A';
    
    let prescriptionsHtml = '';
    if (report.prescriptions && report.prescriptions.length > 0) {
        prescriptionsHtml = `
            <div style="margin-bottom: 15px;">
              <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Prescriptions (Rx)</h3>
              <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                  <thead>
                      <tr style="background-color: #f2f2f2;">
                          <th style="padding: 6px; border: 1px solid #ddd; text-align: left; min-width: 150px;">Medicine</th>
                          <th style="padding: 6px; border: 1px solid #ddd; text-align: left;">Dose</th>
                          <th style="padding: 6px; border: 1px solid #ddd; text-align: left;">When</th>
                          <th style="padding: 6px; border: 1px solid #ddd; text-align: left;">Frequency</th>
                          <th style="padding: 6px; border: 1px solid #ddd; text-align: left;">Duration</th>
                          <th style="padding: 6px; border: 1px solid #ddd; text-align: left; min-width: 150px;">Note</th>
                      </tr>
                  </thead>
                  <tbody>
                      ${report.prescriptions.map(p => `
                          <tr>
                              <td style="padding: 6px; border: 1px solid #ddd;">${p.medicine || ''}</td>
                              <td style="padding: 6px; border: 1px solid #ddd;">${p.dose || ''}</td>
                              <td style="padding: 6px; border: 1px solid #ddd;">${p.when || ''}</td>
                              <td style="padding: 6px; border: 1px solid #ddd;">${p.frequently || ''}</td>
                              <td style="padding: 6px; border: 1px solid #ddd;">${p.duration || ''}</td>
                              <td style="padding: 6px; border: 1px solid #ddd;">${p.note || ''}</td>
                          </tr>
                      `).join('')}
                  </tbody>
              </table>
            </div>
        `;
    }

    return `
      <div style="padding: 30px 20px 120px 20px; font-family: Arial, sans-serif; color: black; width: 210mm; min-height: 297mm; margin: auto; background: white; position: relative;">
        <div style="text-align: right; font-size: 14px; margin-bottom: 20px;">
            <strong>Date:</strong> ${reportDate}
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tbody>
            <tr>
              <td style="vertical-align: top; padding-right: 10px; width: 50%;">
                <h3 style="color: #333; font-size: 16px; margin: 0 0 5px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Doctor Details</h3>
                <p style="margin: 4px 0; font-size: 18px; font-weight: bold; color: hsl(var(--primary));">
                  ${doctor?.name || 'N/A'}
                </p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Designation:</strong> ${doctor?.specialization || 'N/A'}</p>
              </td>
              <td style="vertical-align: top; padding-left: 10px; width: 50%;">
                <h3 style="color: #333; font-size: 16px; margin: 0 0 5px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Patient Details</h3>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${patient?.name || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Age:</strong> ${patient?.age || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Gender:</strong> ${patient?.gender || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Phone:</strong> ${patient?.phone || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>City:</strong> ${patient?.city || 'N/A'}</p>
              </td>
            </tr>
          </tbody>
        </table>

        <div style="margin-bottom: 15px;">
          <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Vitals</h3>
          <table style="width: 100%; font-size: 14px;">
            <tr>
              <td style="padding: 4px 0;"><strong>BP:</strong> ${report.bp || 'N/A'}</td>
              <td style="padding: 4px 0;"><strong>HR:</strong> ${report.hr || 'N/A'}</td>
              <td style="padding: 4px 0;"><strong>SpO2:</strong> ${report.spo2 || 'N/A'}</td>
            </tr>
          </table>
        </div>
        
        <div style="margin-bottom: 15px;">
          <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Chief Complaint & General Examination</h3>
          <div style="white-space: pre-wrap; font-size: 14px; line-height: 1.6;">${report.chiefComplaint || ''}</div>
        </div>

        ${report.complaintNextPastHistory ? `
        <div style="margin-bottom: 15px;">
          <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Complaint Next & Past History</h3>
          <div style="white-space: pre-wrap; font-size: 14px; line-height: 1.6;">${report.complaintNextPastHistory}</div>
        </div>
        ` : ''}

        ${prescriptionsHtml}
        
        ${report.followUpDate ? `
        <div style="margin-bottom: 15px;">
          <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Next Follow-up</h3>
          <p style="font-size: 14px;">${format(parse(report.followUpDate, 'yyyy-MM-dd', new Date()), 'PPP')}</p>
        </div>
        ` : ''}
        
        ${report.investigation ? `
        <div style="margin-bottom: 15px;">
          <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 5px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Investigation</h3>
          <div style="white-space: pre-wrap; font-size: 14px; line-height: 1.6;">${report.investigation}</div>
        </div>
        ` : ''}

         <div style="position: absolute; bottom: 60px; right: 20px; text-align: right;">
            <div style="margin-bottom: 40px;">.........................................</div>
            <div><strong>${doctor?.name || 'N/A'}</strong></div>
            <div>Signature</div>
        </div>
      </div>
    `;
  };

  const handleDownloadPdf = async (report: PatientReport, patient: Patient | undefined, doctor: Doctor | undefined) => {
    const content = getReportHtmlContent(report, patient, doctor);

    const reportElement = document.createElement('div');
    reportElement.innerHTML = content;
    document.body.appendChild(reportElement);

    const canvas = await html2canvas(reportElement.firstChild as HTMLElement, { scale: 2 });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgProps= pdf.getImageProperties(imgData);
    const ratio = imgProps.height / imgProps.width;
    const imgHeight = pdfWidth * ratio;
    
    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
    heightLeft -= pdfHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
      heightLeft -= pdfHeight;
    }
    
    pdf.save(`report-${patient?.name}-${report.submittedDate}.pdf`);
    document.body.removeChild(reportElement);
  };
  
  const handlePrint = (report: PatientReport, patient: Patient | undefined, doctor: Doctor | undefined) => {
      const content = getReportHtmlContent(report, patient, doctor);
      const printWindow = window.open('', '_blank');
      printWindow?.document.write('<html><head><title>Print Report</title>');
      printWindow?.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
      printWindow?.document.write('</head><body>');
      printWindow?.document.write(content);
      printWindow?.document.write('</body></html>');
      printWindow?.document.close();
      printWindow?.focus();
      setTimeout(() => {
          printWindow?.print();
          printWindow?.close();
      }, 250);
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
                </Card>
            </div>
            <div className="lg:col-span-2 flex flex-col gap-6">
                <Card>
                    <CardHeader><Skeleton className="h-8 w-1/3" /><Skeleton className="h-4 w-2/3" /></CardHeader>
                    <CardContent className="space-y-6">
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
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
    return (
      <div className="flex items-center justify-center h-full">
        <p>Please <Link href="/login/doctor" className="underline text-primary">log in</Link> to view patient details.</p>
      </div>
    );
  }

  if (!patient) {
    return notFound();
  }

  return (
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
                            <TableHead>Date</TableHead>
                            <TableHead>Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {patientAppointments.map(app => (
                            <TableRow key={app.id}>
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
            <CardTitle>Submit New Report</CardTitle>
            <CardDescription>
              Add prescriptions, medicines, and optionally upload patient reports.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmitReport)} className="space-y-6">
                 <div className="space-y-2">
                    <Label htmlFor="report-title">Report Title</Label>
                    <Input id="report-title" placeholder="e.g., Follow-up Consultation" {...form.register('title')} />
                    {form.formState.errors.title && <p className="text-sm text-destructive">{form.formState.errors.title.message}</p>}
                </div>

                <div className="grid grid-cols-3 gap-4">
                     <div className="space-y-2">
                        <Label htmlFor="bp">BP (mmHg)</Label>
                        <Input id="bp" placeholder="e.g., 120/80" {...form.register('bp')} />
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="hr">HR (bpm)</Label>
                        <Input id="hr" placeholder="e.g., 72" {...form.register('hr')} />
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="spo2">SpO2 (%)</Label>
                        <Input id="spo2" placeholder="e.g., 98" {...form.register('spo2')} />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="chiefComplaint">Chief Complaint & General Examination</Label>
                    <Textarea id="chiefComplaint" placeholder="Describe the patient's main issues and findings..." rows={3} {...form.register('chiefComplaint')} />
                </div>
                
                 <div className="space-y-2">
                    <Label htmlFor="complaintNextPastHistory">Complaint Next & Past History</Label>
                    <Textarea id="complaintNextPastHistory" placeholder="Describe any relevant past medical history..." rows={3} {...form.register('complaintNextPastHistory')} />
                </div>
                
                <div className="space-y-4">
                    <Label className="text-base font-semibold">Prescriptions (Rx)</Label>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="min-w-[150px]">Medicine</TableHead>
                                    <TableHead className="min-w-[100px]">Dose</TableHead>
                                    <TableHead className="min-w-[120px]">When</TableHead>
                                    <TableHead className="min-w-[100px]">Frequency</TableHead>
                                    <TableHead className="min-w-[100px]">Duration</TableHead>
                                    <TableHead className="min-w-[150px]">Note</TableHead>
                                    <TableHead></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {fields.map((field, index) => (
                                    <TableRow key={field.id}>
                                        <TableCell><Input placeholder="e.g., Paracetamol" {...form.register(`prescriptions.${index}.medicine`)} /></TableCell>
                                        <TableCell><Input placeholder="e.g., 500mg" {...form.register(`prescriptions.${index}.dose`)} /></TableCell>
                                        <TableCell><Input placeholder="e.g., After Food" {...form.register(`prescriptions.${index}.when`)} /></TableCell>
                                        <TableCell><Input placeholder="e.g., 1-0-1" {...form.register(`prescriptions.${index}.frequently`)} /></TableCell>
                                        <TableCell><Input placeholder="e.g., 3 days" {...form.register(`prescriptions.${index}.duration`)} /></TableCell>
                                        <TableCell><Input placeholder="e.g., If SOS" {...form.register(`prescriptions.${index}.note`)} /></TableCell>
                                        <TableCell>
                                            <Button type="button" variant="destructive" size="icon" onClick={() => remove(index)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => append({ medicine: '', dose: '', when: '', frequently: '', duration: '', note: '' })}>
                        <PlusCircle className="mr-2 h-4 w-4" /> Add Row
                    </Button>
                </div>


                 <div className="space-y-2">
                    <Label htmlFor="followUpDate">Next Follow-up Date (Optional)</Label>
                    <Input id="followUpDate" type="date" {...form.register('followUpDate')} />
                </div>
                
                 <div className="space-y-2">
                    <Label htmlFor="investigation">Investigation (Optional)</Label>
                    <Textarea id="investigation" placeholder="e.g., CBC, LFT, KFT..." rows={2} {...form.register('investigation')} />
                </div>


                <Separator />

                <div className="flex justify-end">
                    <Button type="submit" disabled={form.formState.isSubmitting}>
                        {form.formState.isSubmitting ? 'Submitting...' : <><Save className="mr-2 h-4 w-4" />Submit Report</>}
                    </Button>
                </div>
            </form>
          </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Patient Report History</CardTitle>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Title</TableHead>
                            <TableHead>Doctor</TableHead>
                             <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {patientReports.map(report => {
                          const doctor = doctors.find(d => d.id === report.doctorId);
                          return (
                            <TableRow key={report.id}>
                                <TableCell>{report.submittedDate}</TableCell>
                                <TableCell className="font-medium flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" />{report.title}</TableCell>
                                <TableCell>{doctor?.name || 'N/A'}</TableCell>
                                <TableCell className="text-right space-x-2">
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
                                <TableCell colSpan={4} className="h-24 text-center">No reports have been submitted for this patient.</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
