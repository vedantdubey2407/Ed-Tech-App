
import React, { useState, useEffect } from "react";
import { getCourses } from "../api/firestore.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import Spinner from "../components/common/Spinner.jsx";
import CourseCard from "../components/dashboard/CourseCard.jsx";
import { Search } from "lucide-react";
import { CardContainer, CardBody, CardItem } from "../components/ui/3d-card.jsx";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Sphere, MeshDistortMaterial } from "@react-three/drei";

const DashboardPage = ({ onSelectCourse }) => {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const courseData = await getCourses();
        setCourses(courseData);
      } catch (err) {
        setError("Failed to load courses.");
        console.error(err);
      }
      setLoading(false);
    };
    fetchCourses();
  }, []);

  const filteredCourses = courses.filter((course) =>
    course.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner />
      </div>
    );
  }

  if (error) {
    return <div className="text-center text-red-500 mt-10">{error}</div>;
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50">
      {/* --- 3D Animated Background --- */}
      <div className="fixed inset-0 -z-10">
        <Canvas>
          <ambientLight intensity={0.5} />
          <directionalLight position={[2, 2, 2]} />
          <Sphere visible args={[1, 64, 64]} scale={2.5}>
            <MeshDistortMaterial
              color="#818cf8"
              distort={0.3}
              speed={1.5}
              roughness={0.5}
            />
          </Sphere>
          <OrbitControls enableZoom={false} />
        </Canvas>

        {/* Subtle gradient overlay for contrast */}
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-50/60 via-white/80 to-white"></div>
      </div>

      {/* --- HEADER --- */}
      <div className="text-center mb-12 relative z-10 pt-10">
        <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-2 drop-shadow-lg">
          Welcome{" "}
          {user && !user.isAnonymous && user.email
            ? user.email.split("@")[0]
            : "to Your Learning Journey"}
          !
        </h1>
        <p className="text-lg text-slate-600 max-w-3xl mx-auto">
          Select a subject to begin exploring interactive lessons and quizzes.
        </p>
      </div>

      {/* --- SEARCH BAR --- */}
      <div className="mb-10 max-w-lg mx-auto relative z-10">
        <div className="relative">
          <input
            type="text"
            placeholder="Search for a course..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 border border-slate-300 rounded-full shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white/80 backdrop-blur-sm"
          />
          <div className="absolute left-4 top-1/2 -translate-y-1/2">
            <Search className="h-6 w-6 text-slate-400" />
          </div>
        </div>
      </div>

      {/* --- COURSE GRID --- */}
      <div className="relative z-10 pb-20">
        {filteredCourses.length > 0 ? (
          <div
            className="grid gap-8 perspective-1000"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              maxWidth: "1200px",
              margin: "0 auto",
            }}
          >
            {filteredCourses.map((course, index) => (
              <CardContainer key={course.id} containerClassName="h-full">
                <CardBody className="bg-white rounded-2xl shadow-md hover:shadow-xl transition-all duration-500 overflow-hidden">
                  <CardItem translateZ="60" className="h-full w-full">
                    <CourseCard
                      course={course}
                      onSelect={() => onSelectCourse(course.id)}
                      index={index}
                    />
                  </CardItem>
                </CardBody>
              </CardContainer>
            ))}
          </div>
        ) : (
          <div className="text-center py-10 bg-slate-100 rounded-lg max-w-md mx-auto">
            <h3 className="text-xl font-semibold text-slate-700">
              No courses found
            </h3>
            <p className="text-slate-500 mt-2">Try adjusting your search term.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;

