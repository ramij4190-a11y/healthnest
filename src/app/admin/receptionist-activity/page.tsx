
'use client';

import { useEffect, useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { DataStoreEntry } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isValid } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ThumbsUp, ThumbsDown, PhoneForwarded } from 'lucide-react';
import { Input } from '@/components/ui/input';


type TimeRangePreset = 'today' | 'week' | 'month' | 'custom';


export default function ReceptionistActivityPage() {
  const [updatedEntries, setUpdatedEntries] = useState<DataStoreEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  
  const [timeRangePreset, setTimeRangePreset] = useState<TimeRangePreset>('today');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date } | null>(null);

  useEffect(() => {
    setLoading(true);

    const q = query(collection(db, 'data_store'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const entries = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DataStoreEntry));
        const filtered = entries.filter(e => e.response && e.response !== 'Pending' && e.lastFollowUpDate);
        setUpdatedEntries(filtered);
        setLoading(false);
    }, (error) => {
        console.error("Error fetching data:", error);
        toast({ title: "Error", description: "Could not fetch activity data.", variant: "destructive" });
        setLoading(false);
    });

    return () => unsubscribe();
  }, [toast]);
  
  useEffect(() => {
    const now = new Date();
    let start, end;

    switch (timeRangePreset) {
      case 'today':
        start = startOfDay(now);
        end = endOfDay(now);
        break;
      case 'week':
        start = startOfWeek(now);
        end = endOfWeek(now);
        break;
      case 'month':
      default:
        start = startOfMonth(now);
        end = endOfMonth(now);
        break;
       case 'custom':
        const parsedStart = customStartDate ? startOfDay(parseISO(customStartDate)) : null;
        const parsedEnd = customEndDate ? endOfDay(parseISO(customEndDate)) : null;
        if (parsedStart && parsedEnd && isValid(parsedStart) && isValid(parsedEnd)) {
            start = parsedStart;
            end = parsedEnd;
        } else {
            setDateRange(null);
            return;
        }
        break;
    }
    setDateRange({ start, end });
  }, [timeRangePreset, customStartDate, customEndDate]);
  
  const getFilteredEntries = () => {
    if (!dateRange) return [];
    return updatedEntries.filter(entry => {
        if (!entry.lastFollowUpDate) return false;
        const followUpDate = parseISO(entry.lastFollowUpDate);
        return isValid(followUpDate) && followUpDate >= dateRange.start && followUpDate <= dateRange.end;
    }).sort((a,b) => parseISO(b.lastFollowUpDate).getTime() - parseISO(a.lastFollowUpDate).getTime());
  };
  
  const filteredEntries = getFilteredEntries();

  const getResponseCounts = () => {
    const counts = {
      Positive: 0,
      Negative: 0,
    };
    filteredEntries.forEach(entry => {
      if (entry.response === 'Positive') {
        counts.Positive++;
      } else if (entry.response === 'Negative') {
        counts.Negative++;
      }
    });
    return counts;
  };
  
  const responseCounts = getResponseCounts();

  const getRangeTitle = () => {
    switch (timeRangePreset) {
      case 'today': return 'Today\'s';
      case 'week': return 'This Week\'s';
      case 'month': return 'This Month\'s';
       case 'custom': return 'Custom Range';
      default: return 'Total';
    }
  }

  if (loading) {
    return (
        <Card>
            <CardHeader><Skeleton className="h-8 w-1/4" /><Skeleton className="h-4 w-1/2" /></CardHeader>
            <CardContent><div className="space-y-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div></CardContent>
        </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
    <Card>
        <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                    <CardTitle>Receptionist Activity</CardTitle>
                    <CardDescription>Track follow-up calls and patient responses.</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Select value={timeRangePreset} onValueChange={(value) => setTimeRangePreset(value as TimeRangePreset)}>
                        <SelectTrigger className="w-full sm:w-[150px]">
                            <SelectValue placeholder="Select Range" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="today">Today</SelectItem>
                            <SelectItem value="week">This Week</SelectItem>
                            <SelectItem value="month">This Month</SelectItem>
                             <SelectItem value="custom">Custom</SelectItem>
                        </SelectContent>
                    </Select>
                     {timeRangePreset === 'custom' && (
                        <>
                         <Input 
                            type="date"
                            value={customStartDate}
                            onChange={(e) => setCustomStartDate(e.target.value)}
                            className="w-full sm:w-auto"
                        />
                         <Input 
                            type="date"
                            value={customEndDate}
                            onChange={(e) => setCustomEndDate(e.target.value)}
                            className="w-full sm:w-auto"
                        />
                        </>
                    )}
                </div>
            </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Calls Logged</CardTitle>
                <PhoneForwarded className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{filteredEntries.length}</div>
                <p className="text-xs text-muted-foreground">{getRangeTitle()} logged calls</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Positive Responses</CardTitle>
                <ThumbsUp className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{responseCounts.Positive}</div>
                <p className="text-xs text-muted-foreground">{getRangeTitle()} positive feedback</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Negative Responses</CardTitle>
                <ThumbsDown className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{responseCounts.Negative}</div>
                <p className="text-xs text-muted-foreground">{getRangeTitle()} negative feedback</p>
              </CardContent>
            </Card>
        </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Activity Log</CardTitle>
        <CardDescription>
            A detailed list of all follow-up calls logged for the selected period.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sr. No.</TableHead>
              <TableHead>Contact Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Call Date</TableHead>
              <TableHead>Response</TableHead>
              <TableHead>Summary</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEntries.map((entry, index) => (
                <TableRow key={entry.id}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell className="font-medium">{entry.name}</TableCell>
                    <TableCell>{entry.phone}</TableCell>
                    <TableCell>{entry.categoryName}</TableCell>
                    <TableCell>{format(parseISO(entry.lastFollowUpDate), 'PP')}</TableCell>
                    <TableCell>
                        <Badge variant={entry.response === 'Positive' ? 'default' : 'destructive'} className={entry.response === 'Positive' ? 'bg-green-600' : ''}>
                            {entry.response}
                        </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{entry.summary || '-'}</TableCell>
                </TableRow>
              )
            )}
            {filteredEntries.length === 0 && (
                <TableRow>
                    <TableCell colSpan={7} className="text-center h-24">No activity logged for the selected period.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
    </div>
  );
}
