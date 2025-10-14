import { collection, doc, setDoc, getDocs, query, where, getDoc, addDoc, serverTimestamp, arrayUnion, collectionGroup, updateDoc, orderBy, onSnapshot } from "firebase/firestore";
import { db, appId } from './firebase.jsx';

// --- Forum/Discussion Functions ---
export const addPostToForum = (courseId, postData) => {
    const postsRef = collection(db, `/artifacts/${appId}/public/data/courses/${courseId}/posts`);
    return addDoc(postsRef, { ...postData, createdAt: serverTimestamp() });
};

export const getPostsForCourse = (courseId, callback) => {
    const postsRef = collection(db, `/artifacts/${appId}/public/data/courses/${courseId}/posts`);
    const q = query(postsRef, orderBy('createdAt', 'desc'));
    return onSnapshot(q, (querySnapshot) => {
        const posts = [];
        querySnapshot.forEach((doc) => posts.push({ id: doc.id, ...doc.data() }));
        callback(posts);
    });
};
export const getPostsForInstructor = async (instructorId) => {
    // A collectionGroup query looks across all collections with a specific name (in this case, 'posts')
    const postsQuery = query(
        collectionGroup(db, 'posts'),
        where('instructorId', '==', instructorId),
        orderBy('createdAt', 'desc')
    );

    const querySnapshot = await getDocs(postsQuery);
    const posts = [];
    querySnapshot.forEach((doc) => {
        // We need to add the courseId from the document's path
        const courseId = doc.ref.parent.parent.id;
        posts.push({ id: doc.id, courseId, ...doc.data() });
    });
    return posts;
};

// --- Review Functions ---
export const addReviewToCourse = (courseId, reviewData) => {
    const reviewsRef = collection(db, `/artifacts/${appId}/public/data/courses/${courseId}/reviews`);
    return addDoc(reviewsRef, { ...reviewData, createdAt: serverTimestamp() });
};

export const getReviewsForCourse = async (courseId) => {
    const reviewsRef = collection(db, `/artifacts/${appId}/public/data/courses/${courseId}/reviews`);
    const q = query(reviewsRef, orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    const reviews = [];
    querySnapshot.forEach((doc) => reviews.push({ id: doc.id, ...doc.data() }));
    return reviews;
};

// --- Submission & Grading Functions ---
export const createSubmission = (userId, userEmail, assignmentId, fileURL, fileName) => {
    const submissionsRef = collection(db, `/artifacts/${appId}/users/${userId}/submissions`);
    return addDoc(submissionsRef, {
        assignmentId, userId, studentEmail: userEmail, fileURL, fileName,
        submittedAt: serverTimestamp(), grade: null
    });
};

export const getSubmissionsForAssignment = async (assignmentId) => {
    const submissionsQuery = query(collectionGroup(db, 'submissions'), where('assignmentId', '==', assignmentId));
    const querySnapshot = await getDocs(submissionsQuery);
    const submissions = [];
    querySnapshot.forEach((doc) => submissions.push({ id: doc.id, ...doc.data() }));
    return submissions;
};

export const gradeSubmission = (studentId, submissionId, grade) => {
    const submissionRef = doc(db, `/artifacts/${appId}/users/${studentId}/submissions`, submissionId);
    return updateDoc(submissionRef, { grade: grade });
};

export const getSubmissionsForUser = async (userId) => {
    const submissionsRef = collection(db, `/artifacts/${appId}/users/${userId}/submissions`);
    const q = query(submissionsRef, orderBy('submittedAt', 'desc'));
    const querySnapshot = await getDocs(q);
    const submissions = [];
    querySnapshot.forEach((doc) => submissions.push({ id: doc.id, ...doc.data() }));
    return submissions;
};

// --- Assignment Functions ---
export const createAssignment = (courseId, title, description, instructorId) => {
    const assignmentsRef = collection(db, `/artifacts/${appId}/public/data/assignments`);
    return addDoc(assignmentsRef, { courseId, title, description, instructorId, createdAt: serverTimestamp() });
};

export const getAssignmentsForCourse = async (courseId) => {
    const assignmentsRef = collection(db, `/artifacts/${appId}/public/data/assignments`);
    const q = query(assignmentsRef, where("courseId", "==", courseId));
    const querySnapshot = await getDocs(q);
    const assignments = [];
    querySnapshot.forEach((doc) => assignments.push({ id: doc.id, ...doc.data() }));
    return assignments;
};

export const getAssignmentById = async (assignmentId) => {
    const assignmentRef = doc(db, `/artifacts/${appId}/public/data/assignments`, assignmentId);
    const docSnap = await getDoc(assignmentRef);
    if (docSnap.exists()) return { id: docSnap.id, ...docSnap.data() };
    else throw new Error("Assignment not found");
};

export const getAssignmentsByInstructor = async (instructorId) => {
    const assignmentsRef = collection(db, `/artifacts/${appId}/public/data/assignments`);
    const q = query(assignmentsRef, where("instructorId", "==", instructorId));
    const querySnapshot = await getDocs(q);
    const assignments = [];
    querySnapshot.forEach((doc) => assignments.push({ id: doc.id, ...doc.data() }));
    return assignments;
};

// --- Gamification ---
const awardBadge = async (userId, result) => {
    if (result.percentage === 100) {
        const userRef = doc(db, `/artifacts/${appId}/users/${userId}`);
        await setDoc(userRef, {
            badges: arrayUnion({ name: "Perfect Score", quizTitle: result.quizTitle, awardedAt: serverTimestamp() })
        }, { merge: true });
    }
};

// --- Course, Lecture, and Quiz Functions ---
export const getCoursesByInstructor = async (instructorId) => {
    const coursesRef = collection(db, `/artifacts/${appId}/public/data/courses`);
    const q = query(coursesRef, where("instructorId", "==", instructorId));
    const querySnapshot = await getDocs(q);
    const courses = [];
    querySnapshot.forEach((doc) => courses.push({ id: doc.id, ...doc.data() }));
    return courses;
};

export const getLecturesForCourse = async (courseId) => {
    const lecturesRef = collection(db, `/artifacts/${appId}/public/data/lectures`);
    const q = query(lecturesRef, where("courseId", "==", courseId));
    const querySnapshot = await getDocs(q);
    const lectures = [];
    querySnapshot.forEach((doc) => lectures.push({ id: doc.id, ...doc.data() }));
    return lectures;
};

export const getQuizResultsForUser = async (userId) => {
    const resultsRef = collection(db, `/artifacts/${appId}/users/${userId}/quizResults`);
    const q = query(resultsRef, orderBy('completedAt', 'desc'));
    const querySnapshot = await getDocs(q);
    const results = [];
    querySnapshot.forEach((doc) => results.push({ id: doc.id, ...doc.data() }));
    return results;
};

export const saveQuizResult = async (userId, quizId, score, totalQuestions, quizTitle) => {
    const resultsRef = collection(db, `/artifacts/${appId}/users/${userId}/quizResults`);
    const resultData = {
        quizId, quizTitle, score, totalQuestions,
        percentage: Math.round((score / totalQuestions) * 100),
        completedAt: serverTimestamp()
    };
    await addDoc(resultsRef, resultData);
    await awardBadge(userId, resultData);
};

export const getQuizById = async (quizId) => {
    const quizRef = doc(db, `/artifacts/${appId}/public/data/quizzes`, quizId);
    const docSnap = await getDoc(quizRef);
    if (docSnap.exists()) return { id: docSnap.id, ...docSnap.data() };
    else throw new Error("Quiz not found");
};

export const getCourseById = async (courseId) => {
    const courseRef = doc(db, `/artifacts/${appId}/public/data/courses`, courseId);
    const docSnap = await getDoc(courseRef);
    if (docSnap.exists()) return { id: docSnap.id, ...docSnap.data() };
    else throw new Error("Course not found");
};

export const getQuizzesForCourse = async (courseId) => {
    const quizzesRef = collection(db, `/artifacts/${appId}/public/data/quizzes`);
    const q = query(quizzesRef, where("courseId", "==", courseId));
    const querySnapshot = await getDocs(q);
    const quizzes = [];
    querySnapshot.forEach((doc) => quizzes.push({ id: doc.id, ...doc.data() }));
    return quizzes;
};

export const getCourses = async () => {
    const coursesRef = collection(db, `/artifacts/${appId}/public/data/courses`);
    const querySnapshot = await getDocs(coursesRef);
    const courses = [];
    querySnapshot.forEach((doc) => courses.push({ id: doc.id, ...doc.data() }));
    return courses;
};
export const toggleContentCompletion = async (userId, courseId, contentId, isComplete) => {
    const progressRef = doc(db, `/artifacts/${appId}/users/${userId}/progress`, courseId);
    await setDoc(progressRef, {
        completedContent: isComplete ? arrayUnion(contentId) : arrayRemove(contentId)
    }, { merge: true });
};
export const getCourseProgress = (userId, courseId, callback) => {
    const progressRef = doc(db, `/artifacts/${appId}/users/${userId}/progress`, courseId);
    return onSnapshot(progressRef, (docSnap) => {
        if (docSnap.exists() && docSnap.data().completedContent) {
            callback(docSnap.data().completedContent);
        } else {
            callback([]); // No progress found, return empty array
        }
    });
};
// --- Database Seeding ---
export const seedDatabase = async () => {
    try {
        const coursesRef = collection(db, `/artifacts/${appId}/public/data/courses`);
        const coursesSnap = await getDocs(coursesRef);
        
        if (coursesSnap.empty) {
            console.log("Database is empty. Seeding with initial data...");
            
            const coursesData = [
                { id: 'math', title: 'Mathematics', description: 'Explore the world of numbers.' },
                { id: 'science', title: 'Science', description: 'Uncover the mysteries of the natural world.' },
                { id: 'history', title: 'History', description: 'Journey through time.' },
            ];
            for (const course of coursesData) {
                await setDoc(doc(coursesRef, course.id), course);
            }

            const quizzesData = {
                'math-algebra': { 
                    courseId: 'math', title: 'Algebra Basics Quiz',
                    questions: [
                        { question: "What is 'x' in 2x + 3 = 11?", options: ["3", "4", "5", "6"], answer: "4" },
                        { question: "Simplify: 3(x + 2) - 2x", options: ["x + 6", "5x + 6", "x + 5", "x - 6"], answer: "x + 6" }
                    ]
                },
                'science-biology': { 
                    courseId: 'science', title: 'Cell Biology Quiz',
                    questions: [
                        { question: "What is the powerhouse of the cell?", options: ["Nucleus", "Ribosome", "Mitochondrion", "Cell Membrane"], answer: "Mitochondrion" },
                    ]
                },
                'history-ww2': { 
                    courseId: 'history', title: 'World War II Quiz',
                    questions: [
                        { question: "In which year did WWII begin?", options: ["1935", "1939", "1941", "1945"], answer: "1939" },
                    ]
                }
            };
            const quizzesRef = collection(db, `/artifacts/${appId}/public/data/quizzes`);
            for (const [id, quiz] of Object.entries(quizzesData)) {
                await setDoc(doc(quizzesRef, id), quiz);
            }
            console.log("Database seeded successfully.");
        }
    } catch (error) {
        console.error("Error seeding database:", error);
    }
};

