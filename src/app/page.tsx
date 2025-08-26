
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, IndianRupee } from 'lucide-react';
import { Logo } from '@/components/logo';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { BookAppointmentDialog } from './_components/book-appointment-dialog';
import { useToast } from '@/hooks/use-toast';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export default function Home() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const { toast } = useToast();

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const doctorsSnapshot = await getDocs(collection(db, 'doctor'));
      setDoctors(
        doctorsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Doctor))
      );
    } catch (error) {
      console.error('Error fetching doctors:', error);
      toast({
        title: 'Error',
        description: 'Could not fetch doctor information.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  const handleBookClick = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setIsBookingOpen(true);
  };
  
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount || 0);
  };

  return (
    <>
      <div className="flex flex-col min-h-screen">
        <header className="p-4 flex justify-between items-center border-b sticky top-0 bg-background/95 backdrop-blur-sm z-20">
          <Link href="/" className="flex items-center gap-2">
            <Logo />
            <h1 className="text-xl md:text-2xl font-bold">Health Nest Bardhaman</h1>
          </Link>
          <div className="md:flex items-center gap-4">
             <Button variant="ghost" asChild>
                <Link href="/login/receptionist">Receptionist Login</Link>
            </Button>
            <Button variant="ghost" asChild>
                <Link href="/login/doctor">Doctor Login</Link>
            </Button>
            <Button variant="outline" asChild>
                 <Link href="/login/admin">Admin Login</Link>
            </Button>
          </div>
        </header>

        <div className="relative w-full h-64 md:h-96">
            <Image
                src="https://img.freepik.com/free-psd/entrance-emergency-room-hospital-generative-ai_587448-2182.jpg"
                alt="Hospital emergency room entrance"
                fill
                className="object-cover"
                priority
                data-ai-hint="hospital entrance"
            />
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <div className="text-center text-white p-4">
                     <h2 className="text-4xl md:text-5xl font-extrabold mb-4">
                        Your Health, Our Priority
                    </h2>
                    <p className="text-lg md:text-xl max-w-3xl mx-auto">
                        Easily book an appointment with one of our expert doctors. Find the right specialist for your needs and schedule your visit online.
                    </p>
                </div>
            </div>
        </div>

        <main className="flex-grow flex flex-col items-center p-4 md:p-8 bg-gray-50 dark:bg-gray-900/50">
          <div className="w-full max-w-6xl mx-auto text-center">
            <h3 className="text-3xl font-bold text-primary mb-10">Our Doctors</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader className="items-center">
                            <Skeleton className="h-24 w-24 rounded-full" />
                            <div className="text-center pt-4">
                                <Skeleton className="h-6 w-3/4 mx-auto" />
                                <Skeleton className="h-4 w-1/2 mx-auto mt-2" />
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Skeleton className="h-5 w-full" />
                            <Skeleton className="h-5 w-2/3" />
                        </CardContent>
                         <CardFooter>
                            <Skeleton className="h-10 w-full" />
                        </CardFooter>
                    </Card>
                ))
              ) : (
                doctors.map((doctor) => (
                  <Card key={doctor.id} className="text-center flex flex-col">
                     <CardHeader className="items-center">
                      <Avatar className="h-24 w-24 border-2 border-primary/20">
                          <AvatarImage src={doctor.profile_image_url} alt={doctor.name} data-ai-hint="doctor portrait" />
                          <AvatarFallback>{doctor.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                      <div className="pt-4">
                        <CardTitle className="text-xl">
                          {doctor.name}
                        </CardTitle>
                        <CardDescription>{doctor.specialization}</CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-grow space-y-4">
                        <div className="flex items-center justify-center gap-2 text-muted-foreground">
                            <IndianRupee className="h-5 w-5" />
                            <span>{formatCurrency(doctor.fees)} Consultation Fee</span>
                        </div>
                        <div className="flex items-start justify-center gap-2 text-muted-foreground">
                            <Calendar className="h-5 w-5 mt-0.5 shrink-0" />
                            <div>
                                <p className="font-medium text-foreground">Available Days</p>
                                <div className="flex flex-wrap gap-1 mt-1 justify-center">
                                    {doctor.availableDays?.length > 0 ? doctor.availableDays.map(day => (
                                        <Badge key={day} variant="secondary">{day.substring(0,3)}</Badge>
                                    )) : <span className="text-sm">Not available</span>}
                                </div>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter>
                         <Button className="w-full" onClick={() => handleBookClick(doctor)} disabled={!doctor.availableDays || doctor.availableDays.length === 0}>
                            Book Appointment
                        </Button>
                    </CardFooter>
                  </Card>
                ))
              )}
            </div>
          </div>
        </main>
        <footer className="p-4 text-center text-muted-foreground border-t">
          © {new Date().getFullYear()} Health Nest Bardhaman. All rights reserved.
        </footer>
      </div>
      <BookAppointmentDialog
        isOpen={isBookingOpen}
        onOpenChange={setIsBookingOpen}
        doctor={selectedDoctor}
        onBookingConfirmed={() => {
            toast({
                title: 'Booking Request Sent!',
                description: 'Your appointment request has been sent. You will be notified upon confirmation.',
            })
            setIsBookingOpen(false);
        }}
      />
    </>
  );
}
