import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LogIn, User, UserCog } from 'lucide-react';
import { Logo } from '@/components/logo';

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen">
      <header className="p-4 flex justify-start items-center">
        <Logo />
        <h1 className="text-2xl font-bold ml-2">Health Nest Bardhaman</h1>
      </header>
      <main className="flex-grow flex items-center justify-center p-4 bg-gray-50 dark:bg-gray-900/50">
        <div className="w-full max-w-4xl mx-auto text-center">
          <h2 className="text-4xl md:text-5xl font-extrabold text-primary mb-4">
            The Future of Clinic Management is Here
          </h2>
          <p className="text-lg md:text-xl text-muted-foreground mb-12 max-w-2xl mx-auto">
            Streamline your clinic operations with Health Nest Bardhaman. Manage doctors, patients, and appointments with ease and efficiency.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card className="hover:shadow-xl transition-shadow duration-300">
              <CardHeader className="flex flex-col items-center text-center">
                <div className="bg-primary/10 p-4 rounded-full mb-4">
                  <UserCog className="w-10 h-10 text-primary" />
                </div>
                <CardTitle className="text-2xl font-bold">For Admins</CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-muted-foreground mb-6">
                  Manage your entire clinic from one centralized dashboard.
                </p>
                <Button asChild size="lg" className="w-full">
                  <Link href="/login/admin">
                    Admin Login
                    <LogIn className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
            <Card className="hover:shadow-xl transition-shadow duration-300">
              <CardHeader className="flex flex-col items-center text-center">
                <div className="bg-accent/10 p-4 rounded-full mb-4">
                  <User className="w-10 h-10 text-accent" />
                </div>
                <CardTitle className="text-2xl font-bold">For Doctors</CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-muted-foreground mb-6">
                  Access your patient data, appointments, and reports on the go.
                </p>
                <Button asChild size="lg" variant="secondary" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                  <Link href="/login/doctor">
                    Doctor Login
                    <LogIn className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      <footer className="p-4 text-center text-muted-foreground">
        © {new Date().getFullYear()} Health Nest Bardhaman. All rights reserved.
      </footer>
    </div>
  );
}
