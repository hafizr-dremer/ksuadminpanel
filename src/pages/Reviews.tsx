import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Star, MoreHorizontal, CheckCircle, XCircle, Clock, MessageSquare, Send, X, Pencil } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface Review {
  id: string;
  product_id: string | null;
  customer_name: string;
  rating: number | null;
  comment: string | null;
  approved: boolean;
  status: string | null;
  created_at: string;
  admin_reply: string | null;
  admin_reply_at: string | null;
}

const statusStyles: Record<string, string> = {
  pending: 'bg-warning/10 text-warning',
  approved: 'bg-success/10 text-success',
  rejected: 'bg-destructive/10 text-destructive',
};

export default function Reviews() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [editForm, setEditForm] = useState({ customer_name: '', rating: '5', comment: '' });
  const [savingReview, setSavingReview] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    const { data, error } = await supabase
      .from('reviews')
      .select('id,product_id,customer_name,rating,comment,approved,status,created_at,admin_reply,admin_reply_at')
      .order('created_at', { ascending: false });

    if (error) {
      toast({ title: 'Error', description: 'Failed to load reviews', variant: 'destructive' });
    } else {
      setReviews(data || []);
    }
    setLoading(false);
  };

  const updateReviewStatus = async (reviewId: string, status: string) => {
    const { error } = await supabase
      .from('reviews')
      .update({ status, approved: status === 'approved' })
      .eq('id', reviewId);

    if (error) {
      toast({ title: 'Error', description: 'Failed to update review', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Review status updated' });
      fetchReviews();
    }
  };

  const deleteReview = async (reviewId: string) => {
    const { error } = await supabase.from('reviews').delete().eq('id', reviewId);
    if (error) {
      toast({ title: 'Error', description: 'Failed to delete review', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Review deleted' });
      fetchReviews();
    }
  };

  const submitReply = async (reviewId: string) => {
    if (!replyText.trim()) {
      toast({ title: 'Error', description: 'Reply cannot be empty', variant: 'destructive' });
      return;
    }

    setSubmittingReply(true);
    const { error } = await supabase
      .from('reviews')
      .update({ 
        admin_reply: replyText.trim(),
        admin_reply_at: new Date().toISOString()
      })
      .eq('id', reviewId);

    if (error) {
      toast({ title: 'Error', description: 'Failed to submit reply', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Reply submitted successfully' });
      setReplyingTo(null);
      setReplyText('');
      fetchReviews();
    }
    setSubmittingReply(false);
  };

  const deleteReply = async (reviewId: string) => {
    const { error } = await supabase
      .from('reviews')
      .update({ admin_reply: null, admin_reply_at: null })
      .eq('id', reviewId);

    if (error) {
      toast({ title: 'Error', description: 'Failed to delete reply', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Reply deleted' });
      fetchReviews();
    }
  };

  const openEditReview = (review: Review) => {
    setEditingReview(review);
    setEditForm({
      customer_name: review.customer_name || '',
      rating: String(review.rating ?? 5),
      comment: review.comment || '',
    });
  };

  const saveReview = async () => {
    if (!editingReview) return;
    const customerName = editForm.customer_name.trim();
    const comment = editForm.comment.trim();
    const rating = Number(editForm.rating);
    if (!customerName || customerName.length > 60 || !comment || comment.length > 500 || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      toast({
        title: 'Invalid review',
        description: 'Enter a name (1–60 characters), a review (1–500 characters), and a rating from 1 to 5.',
        variant: 'destructive',
      });
      return;
    }

    setSavingReview(true);
    const { error } = await supabase
      .from('reviews')
      .update({ customer_name: customerName, rating, comment })
      .eq('id', editingReview.id);
    setSavingReview(false);

    if (error) {
      toast({ title: 'Error', description: 'Failed to update review', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Review updated' });
      setEditingReview(null);
      fetchReviews();
    }
  };

  const filteredReviews = reviews.filter(review =>
    statusFilter === 'all' || review.status === statusFilter
  );

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Reviews</h1>
        <p className="text-muted-foreground">Manage customer reviews and ratings ({reviews.length} total)</p>
      </div>

      <div className="mb-6 flex items-center gap-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
            <p>No reviews found</p>
          </div>
        ) : (
          filteredReviews.map((review) => (
            <div key={review.id} className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="mb-2 flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${i < review.rating ? 'fill-warning text-warning' : 'text-muted'}`}
                        />
                      ))}
                    </div>
                    <Badge variant="outline" className={statusStyles[review.status || (review.approved ? 'approved' : 'pending')] || ''}>
                      {review.status || (review.approved ? 'approved' : 'pending')}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-card-foreground">{review.customer_name || 'Customer'}</p>
                  <p className="mt-1 text-card-foreground">{review.comment || 'No comment provided'}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {review.product_id ? `Product ID: ${review.product_id.slice(0, 8)}` : 'Store-wide review'}
                  </p>
                  
                  {/* Admin Reply Section */}
                  {review.admin_reply && (
                    <div className="mt-4 rounded-lg bg-muted/50 p-4 border-l-4 border-accent">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-accent">Admin Reply</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {review.admin_reply_at && formatDistanceToNow(new Date(review.admin_reply_at), { addSuffix: true })}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => deleteReply(review.id)}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-card-foreground">{review.admin_reply}</p>
                    </div>
                  )}

                  {/* Reply Input */}
                  {replyingTo === review.id && (
                    <div className="mt-4 space-y-2">
                      <Textarea
                        placeholder="Write your reply..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="min-h-[80px]"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => submitReply(review.id)}
                          disabled={submittingReply}
                        >
                          <Send className="h-4 w-4 mr-1" />
                          {submittingReply ? 'Sending...' : 'Send Reply'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReplyingTo(null);
                            setReplyText('');
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openEditReview(review)}>
                      <Pencil className="mr-2 h-4 w-4" /> Edit review
                    </DropdownMenuItem>
                    {!review.admin_reply && (
                      <DropdownMenuItem onClick={() => {
                        setReplyingTo(review.id);
                        setReplyText('');
                      }}>
                        <MessageSquare className="mr-2 h-4 w-4 text-accent" /> Reply
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => updateReviewStatus(review.id, 'approved')}>
                      <CheckCircle className="mr-2 h-4 w-4 text-success" /> Approve
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => updateReviewStatus(review.id, 'rejected')}>
                      <XCircle className="mr-2 h-4 w-4 text-destructive" /> Reject
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => updateReviewStatus(review.id, 'pending')}>
                      <Clock className="mr-2 h-4 w-4 text-warning" /> Set Pending
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => deleteReview(review.id)} className="text-destructive">
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))
        )}
      </div>
      <Dialog open={!!editingReview} onOpenChange={(open) => !open && setEditingReview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit customer review</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="reviewer-name">Reviewer name</Label>
              <Input
                id="reviewer-name"
                value={editForm.customer_name}
                onChange={(event) => setEditForm((current) => ({ ...current, customer_name: event.target.value }))}
                maxLength={60}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="review-rating">Rating (1–5)</Label>
              <Input
                id="review-rating"
                type="number"
                min={1}
                max={5}
                step={1}
                value={editForm.rating}
                onChange={(event) => setEditForm((current) => ({ ...current, rating: event.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="review-comment">Review</Label>
              <Textarea
                id="review-comment"
                value={editForm.comment}
                onChange={(event) => setEditForm((current) => ({ ...current, comment: event.target.value }))}
                maxLength={500}
                rows={5}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingReview(null)}>Cancel</Button>
            <Button onClick={saveReview} disabled={savingReview}>
              {savingReview ? 'Saving…' : 'Save review'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}