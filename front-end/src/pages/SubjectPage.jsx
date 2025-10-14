import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import {
    getCourseById,
    getQuizzesForCourse,
    getLecturesForCourse,
    getAssignmentsForCourse,
    addReviewToCourse,
    getReviewsForCourse,
    addPostToForum,
    getPostsForCourse,
    toggleContentCompletion,
    getCourseProgress
} from '../api/firestore.jsx';
import Spinner from '../components/common/Spinner.jsx';
import {
    BookOpen,
    FileText,
    PlayCircle,
    ArrowLeft,
    ChevronRight,
    Star,
    Send,
    MessageSquare,
    CheckSquare,
    Square
} from 'lucide-react';


// ⭐ Star Rating Component
const StarRating = ({ rating }) => (
    <div className="flex items-center">
        {[1, 2, 3, 4, 5].map(star => (
            <Star key={star} className={`h-5 w-5 ${rating >= star ? 'text-yellow-400 fill-current' : 'text-slate-300'}`} />
        ))}
    </div>
);

// 🟣 Circular Progress Component
const CircularProgress = ({ percentage }) => {
    const radius = 26;
    const strokeWidth = 4;
    const normalizedRadius = radius - strokeWidth * 2;
    const circumference = normalizedRadius * 2 * Math.PI;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
        <div className="relative flex items-center justify-center">
            <svg height={radius * 2} width={radius * 2} className="-rotate-90 transform">
                <circle
                    stroke="#E5E7EB"
                    fill="transparent"
                    strokeWidth={strokeWidth}
                    r={normalizedRadius}
                    cx={radius}
                    cy={radius}
                />
                <circle
                    stroke="#4F46E5"
                    fill="transparent"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference + ' ' + circumference}
                    strokeDashoffset={strokeDashoffset}
                    r={normalizedRadius}
                    cx={radius}
                    cy={radius}
                    className="transition-all duration-300"
                />
            </svg>
            <span className="absolute text-xs font-semibold text-indigo-600">{Math.round(percentage)}%</span>
        </div>
    );
};


const SubjectPage = ({ subjectId, onBack, onStartQuiz, onPlayVideo, onSelectAssignment }) => {
    const { user } = useAuth();
    const [course, setCourse] = useState(null);
    const [quizzes, setQuizzes] = useState([]);
    const [lectures, setLectures] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [posts, setPosts] = useState([]);
    const [completedContent, setCompletedContent] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Review and post forms
    const [newReviewText, setNewReviewText] = useState('');
    const [newReviewRating, setNewReviewRating] = useState(0);
    const [isSubmittingReview, setIsSubmittingReview] = useState(false);
    const [newPostText, setNewPostText] = useState('');
    const [isPosting, setIsPosting] = useState(false);

    useEffect(() => {
        if (!subjectId) {
            setError('No subject selected.');
            setLoading(false);
            return;
        }

        const fetchData = async () => {
            try {
                setLoading(true);
                const [courseData, qz, lec, assign, rev] = await Promise.all([
                    getCourseById(subjectId),
                    getQuizzesForCourse(subjectId),
                    getLecturesForCourse(subjectId),
                    getAssignmentsForCourse(subjectId),
                    getReviewsForCourse(subjectId)
                ]);
                setCourse(courseData);
                setQuizzes(qz);
                setLectures(lec);
                setAssignments(assign);
                setReviews(rev);
            } catch (err) {
                setError('Failed to load course.');
                console.error(err);
            }
            setLoading(false);
        };

        fetchData();

        const unsubPosts = getPostsForCourse(subjectId, (fetched) => setPosts(fetched));

        let unsubProgress = () => {};
        if (user && !user.isAnonymous) {
            unsubProgress = getCourseProgress(user.uid, subjectId, (progress) => {
                setCompletedContent(progress || []);
            });
        }

        return () => {
            unsubPosts();
            unsubProgress();
        };
    }, [subjectId, user]);

    // ✅ Fix untoggle: update local state instantly
    const handleToggleComplete = async (contentId, isCurrentlyComplete) => {
        if (!user || user.isAnonymous) return;

        const updated = isCurrentlyComplete
            ? completedContent.filter(id => id !== contentId)
            : [...completedContent, contentId];

        setCompletedContent(updated);
        await toggleContentCompletion(user.uid, subjectId, contentId, !isCurrentlyComplete);
    };

    const handleReviewSubmit = async (e) => {
        e.preventDefault();
        if (!newReviewText.trim() || newReviewRating === 0) return;
        setIsSubmittingReview(true);
        try {
            await addReviewToCourse(subjectId, {
                userId: user.uid,
                userEmail: user.email,
                rating: newReviewRating,
                text: newReviewText
            });
            setNewReviewText('');
            setNewReviewRating(0);
            const updated = await getReviewsForCourse(subjectId);
            setReviews(updated);
        } catch (e) {
            console.error('Review error:', e);
        }
        setIsSubmittingReview(false);
    };

    const handlePostSubmit = async (e) => {
        e.preventDefault();
        if (!newPostText.trim()) return;
        setIsPosting(true);
        try {
            await addPostToForum(subjectId, {
                userId: user.uid,
                userEmail: user.email,
                text: newPostText,
                instructorId: course?.instructorId
            });
            setNewPostText('');
        } catch (e) {
            console.error('Post error:', e);
        }
        setIsPosting(false);
    };

    const totalItems = lectures.length + quizzes.length + assignments.length;
    const completedItems = completedContent.length;
    const progress = totalItems > 0 ? (completedItems / totalItems) * 100 : 0;
    const avgRating = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;

    if (loading) return <div className="flex justify-center items-center h-64"><Spinner /></div>;
    if (error) return <div className="text-center text-red-500 mt-10">{error}</div>;

    return (
        <div>
            <button onClick={onBack} className="flex items-center text-sm font-medium text-indigo-600 hover:text-indigo-800 mb-6">
                <ArrowLeft className="h-4 w-4 mr-2" /> Back to Dashboard
            </button>

            <div className="flex justify-between items-center">
                <h1 className="text-4xl font-bold text-slate-900">{course.title}</h1>
                <CircularProgress percentage={progress} />
            </div>

            <div className="flex items-center mt-2">
                <StarRating rating={avgRating} />
                <span className="ml-2 text-slate-600">({reviews.length} reviews)</span>
            </div>

            <p className="text-slate-600 mt-2 text-lg">{course.description}</p>

            <div className="mt-10 space-y-8">

                {/* === Lectures === */}
                {lectures.length > 0 && (
                    <Section
                        title="Video Lectures"
                        items={lectures}
                        icon={PlayCircle}
                        onClick={onPlayVideo}
                        completedContent={completedContent}
                        handleToggleComplete={handleToggleComplete}
                    />
                )}

                {/* === Assignments === */}
                {assignments.length > 0 && (
                    <Section
                        title="Assignments"
                        items={assignments}
                        icon={FileText}
                        onClick={onSelectAssignment}
                        completedContent={completedContent}
                        handleToggleComplete={handleToggleComplete}
                    />
                )}

                {/* === Quizzes === */}
                {quizzes.length > 0 && (
                    <Section
                        title="Available Quizzes"
                        items={quizzes}
                        icon={BookOpen}
                        onClick={onStartQuiz}
                        completedContent={completedContent}
                        handleToggleComplete={handleToggleComplete}
                    />
                )}

                {/* === Reviews === */}
                <ReviewsSection
                    user={user}
                    newReviewText={newReviewText}
                    newReviewRating={newReviewRating}
                    setNewReviewText={setNewReviewText}
                    setNewReviewRating={setNewReviewRating}
                    handleReviewSubmit={handleReviewSubmit}
                    isSubmittingReview={isSubmittingReview}
                    reviews={reviews}
                />

                {/* === Discussion === */}
                <DiscussionSection
                    user={user}
                    newPostText={newPostText}
                    setNewPostText={setNewPostText}
                    handlePostSubmit={handlePostSubmit}
                    isPosting={isPosting}
                    posts={posts}
                    course={course}
                />
            </div>
        </div>
    );
};


// ✅ Section component reused for Lectures, Assignments, Quizzes
const Section = ({ title, items, icon: Icon, onClick, completedContent, handleToggleComplete }) => (
    <div className="bg-white p-6 rounded-xl shadow-md">
        <h2 className="text-2xl font-semibold mb-4 border-b pb-2">{title}</h2>
        <ul className="space-y-3">
            {items.map(item => {
                const isComplete = completedContent.includes(item.id);
                return (
                    <li key={item.id} className="flex items-center">
                        <button onClick={() => handleToggleComplete(item.id, isComplete)} className="p-2 mr-2">
                            {isComplete ? <CheckSquare className="h-6 w-6 text-green-500" /> : <Square className="h-6 w-6 text-slate-300" />}
                        </button>
                        <button
                            onClick={() => onClick(item.id)}
                            className={`w-full flex items-center p-4 rounded-lg transition-colors text-left ${isComplete ? 'bg-green-50' : 'bg-slate-50 hover:bg-indigo-50'}`}
                        >
                            <Icon className={`h-6 w-6 mr-4 ${isComplete ? 'text-green-500' : 'text-indigo-500'}`} />
                            <div className="flex-grow">
                                <h3 className="font-bold text-slate-800">{item.title}</h3>
                            </div>
                            <ChevronRight className="h-5 w-5 text-slate-400" />
                        </button>
                    </li>
                );
            })}
        </ul>
    </div>
);


// ⭐ Reviews Section
const ReviewsSection = ({ user, newReviewText, newReviewRating, setNewReviewText, setNewReviewRating, handleReviewSubmit, isSubmittingReview, reviews }) => (
    <div className="bg-white p-6 rounded-xl shadow-md">
        <h2 className="text-2xl font-semibold mb-4 border-b pb-2">Student Reviews</h2>
        {user && !user.isAnonymous && (
            <form onSubmit={handleReviewSubmit} className="mb-8 p-4 bg-slate-50 rounded-lg">
                <div className="flex items-center mb-2">
                    <span className="mr-3 font-medium">Your Rating:</span>
                    {[1, 2, 3, 4, 5].map(star => (
                        <Star
                            key={star}
                            onClick={() => setNewReviewRating(star)}
                            className={`h-6 w-6 cursor-pointer ${newReviewRating >= star ? 'text-yellow-400 fill-current' : 'text-slate-300'}`}
                        />
                    ))}
                </div>
                <textarea
                    value={newReviewText}
                    onChange={(e) => setNewReviewText(e.target.value)}
                    placeholder="Share your thoughts..."
                    className="w-full p-2 border border-slate-300 rounded-md"
                    rows="3"
                />
                <button
                    type="submit"
                    disabled={isSubmittingReview}
                    className="mt-2 flex items-center justify-center px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:bg-indigo-400"
                >
                    {isSubmittingReview ? <Spinner /> : <><Send className="h-4 w-4 mr-2" />Submit Review</>}
                </button>
            </form>
        )}
        {reviews.length > 0 ? (
            <ul className="space-y-4">
                {reviews.map(r => (
                    <li key={r.id} className="p-4 border-b border-slate-100">
                        <div className="flex items-center mb-1">
                            <StarRating rating={r.rating} />
                            <p className="ml-auto text-xs text-slate-500">{r.userEmail?.split('@')[0] || 'Anonymous'}</p>
                        </div>
                        <p className="text-slate-700">{r.text}</p>
                    </li>
                ))}
            </ul>
        ) : <p className="text-slate-500">No reviews yet.</p>}
    </div>
);


// 💬 Discussion Section
const DiscussionSection = ({ user, newPostText, setNewPostText, handlePostSubmit, isPosting, posts, course }) => (
    <div className="bg-white p-6 rounded-xl shadow-md">
        <h2 className="text-2xl font-semibold mb-4 border-b pb-2 flex items-center">
            <MessageSquare className="h-6 w-6 mr-3 text-indigo-500" /> Course Discussion
        </h2>
        {user && !user.isAnonymous && (
            <form onSubmit={handlePostSubmit} className="mb-8 p-4 bg-slate-50 rounded-lg">
                <textarea
                    value={newPostText}
                    onChange={(e) => setNewPostText(e.target.value)}
                    placeholder="Ask a question or share your thoughts..."
                    className="w-full p-2 border border-slate-300 rounded-md"
                    rows="3"
                />
                <button
                    type="submit"
                    disabled={isPosting}
                    className="mt-2 flex items-center justify-center px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:bg-indigo-400"
                >
                    {isPosting ? <Spinner /> : <><Send className="h-4 w-4 mr-2" />Post</>}
                </button>
            </form>
        )}
        {posts.length > 0 ? (
            <ul className="space-y-4">
                {posts.map(post => {
                    const isInstructor = course?.instructorId && post.userId === course.instructorId;
                    return (
                        <li key={post.id} className={`p-4 rounded-lg ${isInstructor ? 'bg-indigo-100 border-l-4 border-indigo-500' : 'bg-slate-100'}`}>
                            <div className="flex items-center mb-2">
                                <p className="font-bold text-slate-800">{post.userEmail?.split('@')[0] || 'Anonymous'}</p>
                                {isInstructor && <span className="ml-2 text-xs bg-indigo-500 text-white px-2 py-0.5 rounded-full">Instructor</span>}
                                <p className="ml-auto text-xs text-slate-500">{post.createdAt ? new Date(post.createdAt.seconds * 1000).toLocaleString() : ''}</p>
                            </div>
                            <p className="text-slate-700 whitespace-pre-wrap">{post.text}</p>
                        </li>
                    );
                })}
            </ul>
        ) : <p className="text-slate-500 text-center py-4">No questions yet. Be the first!</p>}
    </div>
);

export default SubjectPage;
