import React, { useState, useEffect } from 'react';
import { useAuth } from './contexts/AuthContext.jsx'; // We need this to check the user's status
import { seedDatabase } from './api/firestore.jsx';
import { signOut } from './api/auth.jsx';
import Header from './components/layout/Header.jsx';
import LoginPage from './pages/LoginPage.jsx';
import SignUpPage from './pages/SignUpPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import SubjectPage from './pages/SubjectPage.jsx';
import QuizPage from './pages/QuizPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import InstructorDashboardPage from './pages/InstructorDashboardPage.jsx';
import VideoPlayerPage from './pages/VideoPlayerPage.jsx';
import AssignmentPage from './pages/AssignmentPage.jsx';
import SubmissionsPage from './pages/SubmissionsPage.jsx';
import LandingPage from './pages/LandingPage.jsx'; // Import the new landing page

const App = () => {
    const { user } = useAuth(); // Get the user from our context
    const [page, setPage] = useState('dashboard');
    const [selectedSubjectId, setSelectedSubjectId] = useState(null);
    const [selectedQuizId, setSelectedQuizId] = useState(null);
    const [selectedLecture, setSelectedLecture] = useState(null);
    const [selectedAssignmentId, setSelectedAssignmentId] = useState(null);

    useEffect(() => {
        seedDatabase();
    }, []);

    const handleSelectAssignment = (assignmentId) => {
        setSelectedAssignmentId(assignmentId);
        setPage('assignment');
    };

    const handleSignOut = async () => {
        try {
            await signOut();
            setPage('dashboard');
            setSelectedSubjectId(null);
        } catch (error) {
            console.error("Sign out error", error);
        }
    };

    const handleSelectCourse = (subjectId) => {
        setSelectedSubjectId(subjectId);
        setPage('subject');
    };

    const handleBackToDashboard = () => {
        setSelectedSubjectId(null);
        setPage('dashboard');
    };
    const handleStartQuiz = (quizId) => {
        setSelectedQuizId(quizId);
        setPage('quiz');
    };
    const handleFinishQuiz = () => {
        setSelectedQuizId(null);
        setPage('subject');
    };
    const handlePlayVideo = (lecture) => {
        setSelectedLecture(lecture);
        setPage('videoPlayer');
    };
    const handleViewSubmissions = (assignmentId) => {
        setSelectedAssignmentId(assignmentId);
        setPage('submissions');
    };
    const handleNavigateToCourse = (courseId) => {
        setSelectedSubjectId(courseId);
        setPage('subject');
    };

    const renderContent = () => {
        // --- THIS IS THE KEY LOGIC CHANGE ---
        // If the current page is 'dashboard' AND the user is a guest (anonymous),
        // show the new LandingPage instead.
        if (page === 'dashboard' && user && user.isAnonymous) {
            return <LandingPage onNavigate={setPage} />;
        }
        
        // Otherwise, use the existing navigation logic for all other pages.
        switch (page) {
            case 'login':
                return <LoginPage onNavigate={setPage} />;
            case 'signup':
                return <SignUpPage onNavigate={setPage} />;
            case 'subject':
                return <SubjectPage subjectId={selectedSubjectId} onBack={handleBackToDashboard} onStartQuiz={handleStartQuiz} onPlayVideo={handlePlayVideo} onSelectAssignment={handleSelectAssignment} />;
            case 'quiz':
                return <QuizPage quizId={selectedQuizId} onFinishQuiz={handleFinishQuiz} />;
            case 'profile':
                 return <ProfilePage />;
            case 'instructorDashboard':
                return <InstructorDashboardPage onViewSubmissions={handleViewSubmissions}  onNavigateToCourse={handleNavigateToCourse} />;
            case 'videoPlayer':
                return <VideoPlayerPage lecture={selectedLecture} onBack={() => setPage('subject')} />;
            case 'assignment':
                return <AssignmentPage assignmentId={selectedAssignmentId} onBack={() => setPage('subject')} />;
            case 'submissions':
                return <SubmissionsPage assignmentId={selectedAssignmentId} onBack={() => setPage('instructorDashboard')} />;
            default: // This now defaults to the main course dashboard for LOGGED-IN users
                return <DashboardPage onSelectCourse={handleSelectCourse} />;
        }
    };

    return (
        <div className="bg-slate-50 min-h-screen font-sans text-slate-800">
            {/* We only show the main app header if the user is NOT on the landing page */}
            {!(page === 'dashboard' && user && user.isAnonymous) && (
                <Header onNavigate={setPage} onSignOut={handleSignOut} />
            )}
            {/* The main content area has different padding for the landing page */}
            <main className={page === 'dashboard' && user && user.isAnonymous ? '' : 'p-4 sm:p-6 md:p-8 max-w-7xl mx-auto'}>
                {renderContent()}
            </main>
        </div>
    );
};

export default App;

