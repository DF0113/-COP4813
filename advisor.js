/**
 * COP4813 Assignment 11 - Class Advising Tool & Dynamic Object System
 * Student: Dakota Freed
 * 
 * Key Features:
 *   - Comprehensive JSON data model representing Daytona State College's BSIT curriculum
 *   - Advanced Boolean Prerequisite Engine supporting single, AND, and OR prerequisite logic
 *   - Mutually Exclusive Course Handling (e.g. COP2001 vs COP2800) with automatic partner disabling
 *   - Dynamic Course Note Attachment System (system notes & user custom planning notes)
 *   - HTML5 Drag-and-Drop Semester Planner with dynamic credit tallying and overload alerts
 *   - Degree Progress Analytics (Credits Completed, Planned, Remaining, Progress Bar)
 *   - Quick-load advising presets (New Transfer, Mid-Program Junior, Graduating Senior)
 *   - LocalStorage persistence for user selections, custom notes, and semester plans
 */

// =========================================================
// Global Application State & Fallback JSON Data
// =========================================================

let curriculumData = null;
const completedCourses = new Set();
let studentNotes = {}; // { courseCode: "note string" }
let semesterPlan = {
    "Term 1: Upcoming Fall": [],
    "Term 2: Spring": [],
    "Term 3: Summer": [],
    "Term 4: Senior Fall": []
};

// Filters State
let activeCategory = 'all';
let activeStatus = 'all';
let searchQuery = '';

// Embedded Fallback JSON Data (Guarantees immediate offline operation if file:// CORS prevents fetch)
const FALLBACK_CURRICULUM = {
  "program": {
    "id": "BSIT-DSC",
    "name": "Bachelor of Science in Information Technology (BSIT)",
    "institution": "Daytona State College",
    "department": "School of Computer Science & Engineering Technology",
    "totalCreditsRequired": 120,
    "upperDivisionCredits": 60,
    "catalogYear": "2026-2027",
    "description": "Daytona State College 2+2 Bachelor of Science in Information Technology degree planner. Prepares graduates for software engineering, cyber systems, and web architecture roles."
  },
  "categories": [
    { "id": "foundation", "name": "Lower-Division Foundation & Programming" },
    { "id": "core", "name": "Upper-Division IT Core" },
    { "id": "advanced", "name": "Advanced Specialization Electives" },
    { "id": "capstone", "name": "Senior Capstone & Professional Practice" }
  ],
  "courses": [
    {
      "code": "MAC1105",
      "title": "College Algebra",
      "credits": 3,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Fall", "Spring", "Summer"],
      "prereq": null,
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Linear and quadratic functions, inequalities, graphs, systems of equations, and applications.",
      "systemNote": "Foundational math prerequisite for all computing courses.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/mac-mathematics-calculus-and-precalculus/1000/mac-1105/"
    },
    {
      "code": "STA2023",
      "title": "Elementary Statistics",
      "credits": 3,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Fall", "Spring", "Summer"],
      "prereq": { "type": "and", "rules": ["MAC1105"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Probability distributions, hypothesis testing, confidence intervals, and regression.",
      "systemNote": "Requires MAC1105 with a grade of C or higher.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/sta-statistics/2000/sta-2023/"
    },
    {
      "code": "CGS2100",
      "title": "Microcomputer Applications",
      "credits": 3,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Fall", "Spring", "Summer"],
      "prereq": null,
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Microcomputer hardware, operating environments, word processing, spreadsheets, and databases.",
      "systemNote": "Foundational computing literacy course. Open to all students.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cgs-computer-general-studies/2000/cgs-2100/"
    },
    {
      "code": "CTS2321",
      "title": "Linux Fundamentals",
      "credits": 3,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Fall", "Spring"],
      "prereq": null,
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Linux command structure, file systems, permissions, shell scripting, and basic process management.",
      "systemNote": "Essential prerequisite for upper-division networking and server administration.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cts-computer-technology-and-skills/2000/cts-2321/"
    },
    {
      "code": "CET1112C",
      "title": "Digital Fundamentals & Lab",
      "credits": 4,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "and", "rules": ["MAC1105"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Binary logic gates, Boolean algebra, combinational and sequential circuits, and hands-on laboratory testing.",
      "systemNote": "Requires MAC1105. Includes integrated hands-on circuit laboratory.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cet-computer-engineering-technology/1000/cet-1112c/"
    },
    {
      "code": "COP2001",
      "title": "Computer Programming Concepts",
      "credits": 3,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "and", "rules": ["MAC1105"] },
      "coreq": null,
      "mutuallyExclusiveWith": "COP2800",
      "description": "Core programming constructs: variables, control flow, loops, functions, and structured modular algorithms.",
      "systemNote": "MUTUALLY EXCLUSIVE OPTION: Students must take COP2001 OR COP2800; you do not need to take both.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cop-computer-programming/2000/cop-2001/"
    },
    {
      "code": "COP2800",
      "title": "Computer Programming I (Java)",
      "credits": 3,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Fall", "Spring", "Summer"],
      "prereq": { "type": "and", "rules": ["MAC1105"] },
      "coreq": null,
      "mutuallyExclusiveWith": "COP2001",
      "description": "Object-oriented software development with Java: encapsulation, inheritance, polymorphism, arrays, and GUI basics.",
      "systemNote": "MUTUALLY EXCLUSIVE OPTION: Students must take COP2800 OR COP2001; you do not need to take both.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cop-computer-programming/2000/cop-2800/"
    },
    {
      "code": "CGS2820",
      "title": "Web Programming I",
      "credits": 3,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "or", "rules": ["CGS2100", "COP2001", "COP2800"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "HTML5 semantic page structuring, CSS3 responsive grid layouts, and client-side DOM interaction.",
      "systemNote": "Requires CGS2100 OR introductory programming (COP2001 / COP2800).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cgs-computer-general-studies/2000/cgs-2820/"
    },
    {
      "code": "COP2805",
      "title": "Computer Programming II (Advanced Java)",
      "credits": 3,
      "category": "foundation",
      "level": "Lower Division",
      "terms": ["Spring"],
      "prereq": { "type": "and", "rules": ["COP2800"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Advanced Java: generic collections, multithreading, sockets, JDBC database connectivity, and stream APIs.",
      "systemNote": "Requires Java I (COP2800) with a grade of C or higher.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cop-computer-programming/2000/cop-2805/"
    },
    {
      "code": "COP3530",
      "title": "Data Structures & Algorithms",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "or", "rules": ["COP2800", "COP2001"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Linear and non-linear data structures: linked lists, stacks, queues, trees, hash tables, and asymptotic Big-O efficiency.",
      "systemNote": "Requires either COP2800 OR COP2001.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cop-computer-programming/3000/cop-3530/"
    },
    {
      "code": "CNT4007",
      "title": "Data and Computer Communications",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "or", "rules": ["CTS2321", "CET1112C"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Data transmission principles, OSI reference model, TCP/IP networking, subnets, switching, and routing protocols.",
      "systemNote": "Requires Linux Fundamentals (CTS2321) OR Digital Fundamentals (CET1112C).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cnt-computer-networks/4000/cnt-4007/"
    },
    {
      "code": "CEN4010",
      "title": "Software Engineering",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "or", "rules": ["COP3530", "COP2805"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Software development models, Agile methodologies, UML architectural modeling, design patterns, testing, and QA.",
      "systemNote": "Requires Data Structures (COP3530) OR Advanced Java (COP2805).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cen-computer-engineering/4000/cen-4010/"
    },
    {
      "code": "COP4813",
      "title": "Web Systems I",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": {
        "type": "and",
        "rules": [
          { "type": "or", "rules": ["COP2001", "COP2800"] },
          "CGS2820"
        ]
      },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Advanced client-side scripting, DHTML, DOM manipulation, asynchronous JSON, HTML5 Canvas graphics, and accessibility.",
      "systemNote": "Requires (COP2001 OR COP2800) AND CGS2820.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cop-computer-programming/4000/cop-4813/"
    },
    {
      "code": "CNT4703",
      "title": "Voice and Data Network Design",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Spring"],
      "prereq": { "type": "and", "rules": ["CNT4007"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Converged network architectures, VoIP quality of service (QoS), VLAN configuration, and campus network design.",
      "systemNote": "Requires Data and Computer Communications (CNT4007).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cnt-computer-networks/4000/cnt-4703/"
    },
    {
      "code": "CIS4250",
      "title": "Ethical and Legal Issues in IT",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Fall", "Spring", "Summer"],
      "prereq": { "type": "or", "rules": ["CGS2100", "CTS2321"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Legal liability, digital privacy rights, software intellectual property, cybersecurity law, and professional codes of ethics.",
      "systemNote": "Requires foundational computing standing.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cis-computer-information-systems/4000/cis-4250/"
    },
    {
      "code": "CTS3348",
      "title": "Linux System Administration",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Spring"],
      "prereq": { "type": "and", "rules": ["CTS2321"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Enterprise Linux administration: package management, LVM storage, DNS, Apache web servers, and bash automation.",
      "systemNote": "Requires Linux Fundamentals (CTS2321).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cts-computer-technology-and-skills/3000/cts-3348/"
    },
    {
      "code": "ISM4320",
      "title": "Information Systems Security",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "and", "rules": ["CNT4007"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Cryptography, access control matrices, authentication protocols, perimeter security, and vulnerability management.",
      "systemNote": "Requires Data and Computer Communications (CNT4007).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/ism-information-systems-management/4000/ism-4320/"
    },
    {
      "code": "CEN4801",
      "title": "Systems Integration",
      "credits": 3,
      "category": "core",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "and", "rules": ["CEN4010"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Integration of enterprise heterogeneous systems, RESTful microservices, middleware messaging, and automated integration testing.",
      "systemNote": "Requires Software Engineering (CEN4010).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cen-computer-engineering/4000/cen-4801/"
    },
    {
      "code": "CAP4104",
      "title": "Human-Computer Interaction",
      "credits": 3,
      "category": "advanced",
      "level": "Upper Division",
      "terms": ["Fall"],
      "prereq": { "type": "or", "rules": ["COP4813", "CEN4010"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Usability engineering, cognitive models, heuristic evaluation, responsive accessibility (WCAG), and wireframing.",
      "systemNote": "Requires Web Systems I (COP4813) OR Software Engineering (CEN4010).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cap-computer-applications/4000/cap-4104/"
    },
    {
      "code": "COP4708",
      "title": "Advanced Database Management",
      "credits": 3,
      "category": "advanced",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "or", "rules": ["CGS2100", "COP2800", "COP2001"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Relational database normalization (3NF/BCNF), complex SQL queries, transaction locks (ACID), and NoSQL storage.",
      "systemNote": "Requires introductory programming (COP2001/COP2800) OR CGS2100.",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cop-computer-programming/4000/cop-4708/"
    },
    {
      "code": "CNT4403",
      "title": "Network Security & Firewalls",
      "credits": 3,
      "category": "advanced",
      "level": "Upper Division",
      "terms": ["Spring"],
      "prereq": { "type": "and", "rules": ["ISM4320"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Stateful firewall engineering, DMZ deployment, IPsec/SSL VPNs, intrusion detection, and perimeter defense.",
      "systemNote": "Requires Information Systems Security (ISM4320).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cnt-computer-networks/4000/cnt-4403/"
    },
    {
      "code": "CIS4510",
      "title": "IT Project Management",
      "credits": 3,
      "category": "capstone",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "and", "rules": ["CEN4010"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Project management frameworks (PMBOK/Agile), work breakdown structures, risk assessment, budget estimation, and scheduling.",
      "systemNote": "Requires Software Engineering (CEN4010).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cis-computer-information-systems/4000/cis-4510/"
    },
    {
      "code": "CEN4930",
      "title": "Senior IT Capstone Project",
      "credits": 3,
      "category": "capstone",
      "level": "Upper Division",
      "terms": ["Fall", "Spring"],
      "prereq": { "type": "and", "rules": ["CEN4801", "CIS4510", "COP4813"] },
      "coreq": null,
      "mutuallyExclusiveWith": null,
      "description": "Culminating senior design project. Teams architect, build, test, and publicly present an enterprise IT system.",
      "systemNote": "Final graduating term course. Requires Systems Integration (CEN4801), Project Management (CIS4510), AND Web Systems I (COP4813).",
      "catalogUrl": "https://daytonastate.smartcatalogiq.com/en/2026-2027/catalog/courses/cen-computer-engineering/4000/cen-4930/"
    }
  ]
};

// =========================================================
// Initialization
// =========================================================

document.addEventListener('DOMContentLoaded', () => {
    loadSavedState();
    loadCurriculumData();
    setupEventListeners();
});

/**
 * Loads user state from localStorage
 */
function loadSavedState() {
    try {
        const savedCompleted = localStorage.getItem('dsc_advisor_completed');
        if (savedCompleted) {
            const arr = JSON.parse(savedCompleted);
            arr.forEach(c => completedCourses.add(c));
        }

        const savedNotes = localStorage.getItem('dsc_advisor_notes');
        if (savedNotes) {
            studentNotes = JSON.parse(savedNotes);
        }

        const savedPlan = localStorage.getItem('dsc_advisor_plan');
        if (savedPlan) {
            semesterPlan = JSON.parse(savedPlan);
        }
    } catch (e) {
        console.warn('Could not restore previous state from localStorage:', e);
    }
}

/**
 * Persists user state to localStorage
 */
function saveState() {
    try {
        localStorage.setItem('dsc_advisor_completed', JSON.stringify([...completedCourses]));
        localStorage.setItem('dsc_advisor_notes', JSON.stringify(studentNotes));
        localStorage.setItem('dsc_advisor_plan', JSON.stringify(semesterPlan));
    } catch (e) {
        console.warn('Could not save state to localStorage:', e);
    }
}

/**
 * Loads curriculum JSON asynchronously with graceful fallback
 */
function loadCurriculumData() {
    fetch('bsit_courses.json')
        .then(response => {
            if (!response.ok) throw new Error('Network response was not ok');
            return response.json();
        })
        .then(data => {
            curriculumData = data;
            renderAdvisor();
        })
        .catch(err => {
            console.log('Loading local JSON fallback data due to fetch limitation:', err);
            curriculumData = FALLBACK_CURRICULUM;
            renderAdvisor();
        });
}

/**
 * Attaches event listeners to toolbar and filter controls
 */
function setupEventListeners() {
    // Preset buttons
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            applyPreset(btn.dataset.preset);
        });
    });

    // Search bar
    const searchInput = document.getElementById('search-course');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value.trim().toLowerCase();
            renderCurriculumView();
        });
    }

    // Category filter
    const catSelect = document.getElementById('filter-category');
    if (catSelect) {
        catSelect.addEventListener('change', (e) => {
            activeCategory = e.target.value;
            renderCurriculumView();
        });
    }

    // Status filter
    const statusSelect = document.getElementById('filter-status');
    if (statusSelect) {
        statusSelect.addEventListener('change', (e) => {
            activeStatus = e.target.value;
            renderCurriculumView();
        });
    }

    // Add semester button
    const addSemBtn = document.getElementById('btn-add-semester');
    if (addSemBtn) {
        addSemBtn.addEventListener('click', addNewSemester);
    }

    // Export plan button
    const exportBtn = document.getElementById('btn-export-plan');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportPlanAsJSON);
    }

    // Clear plan button
    const clearPlanBtn = document.getElementById('btn-clear-plan');
    if (clearPlanBtn) {
        clearPlanBtn.addEventListener('click', clearSemesterPlan);
    }

    // Print summary button
    const printBtn = document.getElementById('btn-print-summary');
    if (printBtn) {
        printBtn.addEventListener('click', () => window.print());
    }
}

// =========================================================
// Boolean Prerequisite & Business Rules Engine
// =========================================================

/**
 * Evaluates whether prerequisites are satisfied given completed course codes.
 * Supports recursive AND and OR trees.
 */
function evaluatePrerequisites(prereq, completedCodes) {
    if (!prereq) {
        return { satisfied: true, missing: [], description: 'None' };
    }

    if (typeof prereq === 'string') {
        const satisfied = completedCodes.has(prereq);
        return {
            satisfied,
            missing: satisfied ? [] : [prereq],
            description: prereq
        };
    }

    if (Array.isArray(prereq)) {
        if (prereq.length === 0) return { satisfied: true, missing: [], description: 'None' };
        const missing = prereq.filter(code => !completedCodes.has(code));
        return {
            satisfied: missing.length === 0,
            missing,
            description: prereq.join(' AND ')
        };
    }

    if (prereq.type === 'or') {
        let anySatisfied = false;
        const subDescriptions = [];
        const missingOptions = [];

        for (const rule of prereq.rules) {
            const res = evaluatePrerequisites(rule, completedCodes);
            subDescriptions.push(res.description);
            if (res.satisfied) {
                anySatisfied = true;
            } else {
                missingOptions.push(res.description);
            }
        }

        return {
            satisfied: anySatisfied,
            missing: anySatisfied ? [] : [missingOptions.join(' OR ')],
            description: subDescriptions.join(' OR ')
        };
    }

    if (prereq.type === 'and') {
        let allSatisfied = true;
        const missing = [];
        const subDescriptions = [];

        for (const rule of prereq.rules) {
            const res = evaluatePrerequisites(rule, completedCodes);
            subDescriptions.push(res.description);
            if (!res.satisfied) {
                allSatisfied = false;
                missing.push(...res.missing);
            }
        }

        return {
            satisfied: allSatisfied,
            missing,
            description: subDescriptions.join(' AND ')
        };
    }

    return { satisfied: true, missing: [], description: 'None' };
}

/**
 * Checks if a course is mutually exclusive with another completed course
 * (e.g. COP2001 vs COP2800)
 */
function checkMutualExclusion(course, completedCodes) {
    if (!course.mutuallyExclusiveWith) {
        return { isExclusive: false, partnerCode: null };
    }
    const partner = course.mutuallyExclusiveWith;
    if (completedCodes.has(partner)) {
        return { isExclusive: true, partnerCode: partner };
    }
    return { isExclusive: false, partnerCode: partner };
}

// =========================================================
// Dynamic DOM Rendering Engine
// =========================================================

/**
 * Master render routine
 */
function renderAdvisor() {
    if (!curriculumData) return;
    renderCurriculumView();
    renderSemesterPlannerView();
    updateProgressAnalytics();
}

/**
 * Dynamically builds course cards from JSON data with status and attached notes
 */
function renderCurriculumView() {
    const container = document.getElementById('curriculum-container');
    if (!container) return;

    container.innerHTML = '';

    // Filter courses based on active filters
    const filteredCourses = curriculumData.courses.filter(course => {
        // Category filter
        if (activeCategory !== 'all' && course.category !== activeCategory) {
            return false;
        }

        // Search query
        if (searchQuery) {
            const haystack = `${course.code} ${course.title} ${course.description}`.toLowerCase();
            if (!haystack.includes(searchQuery)) return false;
        }

        // Status filter
        const isCompleted = completedCourses.has(course.code);
        const prereqEval = evaluatePrerequisites(course.prereq, completedCourses);
        const exclusion = checkMutualExclusion(course, completedCourses);

        let status = 'locked';
        if (isCompleted) {
            status = 'taken';
        } else if (exclusion.isExclusive) {
            status = 'fulfilled';
        } else if (prereqEval.satisfied) {
            status = 'eligible';
        }

        if (activeStatus !== 'all' && status !== activeStatus) {
            return false;
        }

        return true;
    });

    if (filteredCourses.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'empty-results-message';
        emptyMsg.innerHTML = '<p>No courses match your active search and filter criteria. Try resetting your filters above.</p>';
        container.appendChild(emptyMsg);
        return;
    }

    // Group filtered courses by category
    const categoriesMap = {};
    curriculumData.categories.forEach(cat => {
        categoriesMap[cat.id] = { ...cat, courses: [] };
    });

    filteredCourses.forEach(course => {
        if (categoriesMap[course.category]) {
            categoriesMap[course.category].courses.push(course);
        }
    });

    // Dynamically build category sections and course cards
    for (const catId in categoriesMap) {
        const cat = categoriesMap[catId];
        if (cat.courses.length === 0) continue;

        const catSection = document.createElement('div');
        catSection.className = 'curriculum-category-group';

        const catHeader = document.createElement('div');
        catHeader.className = 'category-group-header';
        catHeader.innerHTML = `<h3>${cat.name}</h3><small>${cat.courses.length} courses</small>`;
        catSection.appendChild(catHeader);

        const grid = document.createElement('div');
        grid.className = 'course-cards-grid';

        cat.courses.forEach(course => {
            const card = createDynamicCourseCard(course);
            grid.appendChild(card);
        });

        catSection.appendChild(grid);
        container.appendChild(catSection);
    }
}

/**
 * Dynamically constructs an individual Course Card DOM node
 */
function createDynamicCourseCard(course) {
    const isCompleted = completedCourses.has(course.code);
    const prereqEval = evaluatePrerequisites(course.prereq, completedCourses);
    const exclusion = checkMutualExclusion(course, completedCourses);

    // Determine card status
    let statusClass = 'status-locked';
    let statusLabel = 'Prerequisites Not Met';
    let statusBadgeIcon = '🔒';

    if (isCompleted) {
        statusClass = 'status-taken';
        statusLabel = 'Completed';
        statusBadgeIcon = '✔';
    } else if (exclusion.isExclusive) {
        statusClass = 'status-fulfilled';
        statusLabel = `Satisfied by ${exclusion.partnerCode}`;
        statusBadgeIcon = '★';
    } else if (prereqEval.satisfied) {
        statusClass = 'status-eligible';
        statusLabel = 'Eligible to Take';
        statusBadgeIcon = '⚡';
    }

    const card = document.createElement('article');
    card.className = `course-card ${statusClass}`;
    card.id = `card-${course.code}`;
    card.setAttribute('data-code', course.code);

    // Enable HTML5 drag-and-drop if eligible or taken
    if (!isCompleted && prereqEval.satisfied && !exclusion.isExclusive) {
        card.setAttribute('draggable', 'true');
        card.addEventListener('dragstart', handleDragStart);
        card.addEventListener('dragend', handleDragEnd);
    }

    // Top Header: Code, Title, Credits, Status Badge
    const cardHeader = document.createElement('div');
    cardHeader.className = 'course-card-header';

    const titleArea = document.createElement('div');
    titleArea.className = 'course-title-area';
    titleArea.innerHTML = `
        <div class="course-code-row">
            <strong class="course-code">${course.code}</strong>
            <span class="course-credits">${course.credits} Credits</span>
            <span class="course-level-tag">${course.level}</span>
        </div>
        <h4 class="course-title">${course.title}</h4>
    `;

    const statusBadge = document.createElement('div');
    statusBadge.className = `status-pill-badge ${statusClass}`;
    statusBadge.innerHTML = `<span class="badge-icon">${statusBadgeIcon}</span> ${statusLabel}`;

    cardHeader.appendChild(titleArea);
    cardHeader.appendChild(statusBadge);
    card.appendChild(cardHeader);

    // Course Description
    const desc = document.createElement('p');
    desc.className = 'course-description';
    desc.textContent = course.description;
    card.appendChild(desc);

    // Prerequisites Information Box
    const prereqBox = document.createElement('div');
    prereqBox.className = 'course-prereq-box';

    if (!course.prereq) {
        prereqBox.innerHTML = '<span class="prereq-label">Prerequisites:</span> <span class="prereq-val none">None (Open to all students)</span>';
    } else {
        const missingHtml = (!prereqEval.satisfied && !isCompleted)
            ? `<div class="prereq-missing-alert"><strong>Missing:</strong> ${escapeHtml(prereqEval.missing.join(', '))}</div>`
            : '';
        prereqBox.innerHTML = `
            <span class="prereq-label">Prerequisites:</span>
            <span class="prereq-val">${escapeHtml(prereqEval.description)}</span>
            ${missingHtml}
        `;
    }
    card.appendChild(prereqBox);

    // Attached System Note (Requirement 5)
    if (course.systemNote) {
        const sysNoteBox = document.createElement('div');
        sysNoteBox.className = 'course-system-note';
        sysNoteBox.innerHTML = `<span class="sys-note-icon">&#9432;</span> <strong>Program Note:</strong> ${escapeHtml(course.systemNote)}`;
        card.appendChild(sysNoteBox);
    }

    // Attached Student Note Editor (Requirement 5: attach user information to class)
    const currentStudentNote = studentNotes[course.code] || '';
    const studentNoteWrapper = document.createElement('div');
    studentNoteWrapper.className = 'student-note-wrapper';

    studentNoteWrapper.innerHTML = `
        <div class="student-note-display" id="note-display-${course.code}" style="${currentStudentNote ? '' : 'display: none;'}">
            <span class="note-pin-icon">&#128204;</span>
            <span class="note-text" id="note-text-${course.code}">${escapeHtml(currentStudentNote)}</span>
            <button type="button" class="btn-edit-note" data-code="${course.code}" title="Edit note">&#9998; Edit</button>
        </div>
        <div class="student-note-editor" id="note-editor-${course.code}" style="${currentStudentNote ? 'display: none;' : ''}">
            <input type="text" class="student-note-input" id="note-input-${course.code}" placeholder="Attach note (e.g., Grade: A, Summer term, transfer credit)..." value="${escapeHtml(currentStudentNote)}">
            <button type="button" class="btn-save-note" data-code="${course.code}">Save Note</button>
        </div>
    `;
    card.appendChild(studentNoteWrapper);

    // Bottom Action Controls Bar
    const cardFooter = document.createElement('div');
    cardFooter.className = 'course-card-footer';

    // Completed Checkbox
    const checkLabel = document.createElement('label');
    checkLabel.className = 'checkbox-course-taken';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = isCompleted;
    checkbox.setAttribute('data-code', course.code);

    // Mutual exclusion disable logic (Requirement 4)
    if (exclusion.isExclusive && !isCompleted) {
        checkbox.disabled = true;
        checkLabel.classList.add('disabled-exclusive');
        checkLabel.title = `Disabled because mutually exclusive requirement ${exclusion.partnerCode} is already completed.`;
    }

    checkbox.addEventListener('change', (e) => {
        handleCourseCompletionToggle(course.code, e.target.checked);
    });

    checkLabel.appendChild(checkbox);
    const checkText = document.createElement('span');
    checkText.textContent = isCompleted ? 'Completed / Taken' : 'Mark as Completed';
    checkLabel.appendChild(checkText);
    cardFooter.appendChild(checkLabel);

    // Action Buttons: Drag Handle / Quick Schedule Dropdown / Catalog Link
    const actionsGroup = document.createElement('div');
    actionsGroup.className = 'card-actions-group';

    // Quick Schedule select (Touch & Accessibility friendly)
    if (!isCompleted && prereqEval.satisfied && !exclusion.isExclusive) {
        const scheduleSelect = document.createElement('select');
        scheduleSelect.className = 'schedule-quick-select';
        scheduleSelect.setAttribute('aria-label', `Schedule ${course.code} to semester`);
        scheduleSelect.innerHTML = '<option value="">+ Add to Term...</option>';
        for (const semName in semesterPlan) {
            scheduleSelect.innerHTML += `<option value="${escapeHtml(semName)}">${escapeHtml(semName)}</option>`;
        }
        scheduleSelect.addEventListener('change', (e) => {
            const targetSem = e.target.value;
            if (targetSem) {
                addCourseToSemester(course.code, targetSem);
                e.target.value = '';
            }
        });
        actionsGroup.appendChild(scheduleSelect);
    }

    // Official Catalog Link
    if (course.catalogUrl) {
        const catalogLink = document.createElement('a');
        catalogLink.href = course.catalogUrl;
        catalogLink.target = '_blank';
        catalogLink.rel = 'noopener';
        catalogLink.className = 'catalog-link-btn';
        catalogLink.innerHTML = 'Catalog &#8599;';
        catalogLink.title = `View official Daytona State College catalog description for ${course.code}`;
        actionsGroup.appendChild(catalogLink);
    }

    cardFooter.appendChild(actionsGroup);
    card.appendChild(cardFooter);

    // Event listener for note save button
    const saveNoteBtn = studentNoteWrapper.querySelector('.btn-save-note');
    if (saveNoteBtn) {
        saveNoteBtn.addEventListener('click', () => {
            const input = studentNoteWrapper.querySelector('.student-note-input');
            saveStudentNote(course.code, input.value.trim());
        });
    }

    // Event listener for note edit button
    const editNoteBtn = studentNoteWrapper.querySelector('.btn-edit-note');
    if (editNoteBtn) {
        editNoteBtn.addEventListener('click', () => {
            const display = studentNoteWrapper.querySelector('.student-note-display');
            const editor = studentNoteWrapper.querySelector('.student-note-editor');
            display.style.display = 'none';
            editor.style.display = 'flex';
        });
    }

    return card;
}

/**
 * Handles course checkbox toggle
 */
function handleCourseCompletionToggle(courseCode, isChecked) {
    if (isChecked) {
        completedCourses.add(courseCode);
        // Remove from semester plan if it was planned
        removeCourseFromAllSemesters(courseCode);
    } else {
        completedCourses.delete(courseCode);
    }

    saveState();
    renderAdvisor();
}

/**
 * Saves a student's personal custom note attached to a course
 */
function saveStudentNote(courseCode, noteText) {
    if (noteText) {
        studentNotes[courseCode] = noteText;
    } else {
        delete studentNotes[courseCode];
    }
    saveState();
    renderAdvisor();
}

// =========================================================
// Drag-and-Drop Semester Planner Engine
// =========================================================

function handleDragStart(e) {
    const courseCode = this.getAttribute('data-code');
    e.dataTransfer.setData('text/plain', courseCode);
    e.dataTransfer.effectAllowed = 'copyMove';
    this.classList.add('is-dragging');
}

function handleDragEnd() {
    this.classList.remove('is-dragging');
    document.querySelectorAll('.semester-drop-target').forEach(el => {
        el.classList.remove('drag-over');
    });
}

function setupSemesterDropTarget(targetEl, semName) {
    targetEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        targetEl.classList.add('drag-over');
    });

    targetEl.addEventListener('dragleave', (e) => {
        if (!targetEl.contains(e.relatedTarget)) {
            targetEl.classList.remove('drag-over');
        }
    });

    targetEl.addEventListener('drop', (e) => {
        e.preventDefault();
        targetEl.classList.remove('drag-over');
        const courseCode = e.dataTransfer.getData('text/plain');
        if (courseCode) {
            addCourseToSemester(courseCode, semName);
        }
    });
}

/**
 * Adds a course into a specific semester column
 */
function addCourseToSemester(courseCode, semesterName) {
    if (!semesterPlan[semesterName]) {
        semesterPlan[semesterName] = [];
    }

    // Check if already in this semester
    if (semesterPlan[semesterName].includes(courseCode)) {
        return;
    }

    // Remove from other semesters so a course isn't duplicated
    removeCourseFromAllSemesters(courseCode);

    // Add to semester
    semesterPlan[semesterName].push(courseCode);

    saveState();
    renderAdvisor();
}

function removeCourseFromAllSemesters(courseCode) {
    for (const semName in semesterPlan) {
        semesterPlan[semName] = semesterPlan[semName].filter(c => c !== courseCode);
    }
}

function removeCourseFromSemester(courseCode, semesterName) {
    if (semesterPlan[semesterName]) {
        semesterPlan[semesterName] = semesterPlan[semesterName].filter(c => c !== courseCode);
        saveState();
        renderAdvisor();
    }
}

/**
 * Dynamically renders the Semester Planner drop target columns
 */
function renderSemesterPlannerView() {
    const plannerContainer = document.getElementById('semester-columns-container');
    if (!plannerContainer) return;

    plannerContainer.innerHTML = '';

    for (const semName in semesterPlan) {
        const plannedCodes = semesterPlan[semName];

        // Calculate semester credits
        let semCredits = 0;
        const plannedCourseObjects = [];

        plannedCodes.forEach(code => {
            const courseObj = curriculumData.courses.find(c => c.code === code);
            if (courseObj) {
                semCredits += courseObj.credits;
                plannedCourseObjects.push(courseObj);
            }
        });

        // Create column container
        const col = document.createElement('div');
        col.className = 'semester-column';

        // Column Header
        const colHeader = document.createElement('div');
        colHeader.className = 'semester-col-header';

        const overloadWarning = (semCredits > 15) ? '<span class="sem-overload-tag">Heavy Load</span>' : '';

        colHeader.innerHTML = `
            <div class="sem-header-title">
                <h4>${escapeHtml(semName)}</h4>
                <div class="sem-header-sub">
                    <span class="sem-credits-badge">${semCredits} Credits</span>
                    ${overloadWarning}
                </div>
            </div>
            <button type="button" class="btn-clear-sem" data-sem="${escapeHtml(semName)}" title="Clear all courses from this term">&times;</button>
        `;
        col.appendChild(colHeader);

        // Drop Target Area
        const dropArea = document.createElement('div');
        dropArea.className = 'semester-drop-target';
        setupSemesterDropTarget(dropArea, semName);

        if (plannedCourseObjects.length === 0) {
            dropArea.innerHTML = `
                <div class="empty-drop-placeholder">
                    <div class="drop-hint-icon">&#x21E3;</div>
                    <p>Drag eligible courses here</p>
                    <small>or use "+ Add to Term" on course cards</small>
                </div>
            `;
        } else {
            plannedCourseObjects.forEach(course => {
                const item = document.createElement('div');
                item.className = 'planned-course-pill';
                item.innerHTML = `
                    <div class="pill-info">
                        <strong>${course.code}</strong>
                        <span class="pill-title">${escapeHtml(course.title)}</span>
                        <span class="pill-credits">(${course.credits} cr)</span>
                    </div>
                    <button type="button" class="btn-remove-pill" title="Remove from this term">&times;</button>
                `;

                const removeBtn = item.querySelector('.btn-remove-pill');
                removeBtn.addEventListener('click', () => {
                    removeCourseFromSemester(course.code, semName);
                });

                dropArea.appendChild(item);
            });
        }

        col.appendChild(dropArea);
        plannerContainer.appendChild(col);

        // Clear semester button listener
        const clearSemBtn = colHeader.querySelector('.btn-clear-sem');
        if (clearSemBtn) {
            clearSemBtn.addEventListener('click', () => {
                semesterPlan[semName] = [];
                saveState();
                renderAdvisor();
            });
        }
    }
}

/**
 * Adds a new custom semester column dynamically
 */
function addNewSemester() {
    const semCount = Object.keys(semesterPlan).length + 1;
    const newSemName = `Term ${semCount}: Future Semester`;
    semesterPlan[newSemName] = [];
    saveState();
    renderAdvisor();
}

function clearSemesterPlan() {
    for (const semName in semesterPlan) {
        semesterPlan[semName] = [];
    }
    saveState();
    renderAdvisor();
}

// =========================================================
// Degree Progress Analytics Dashboard
// =========================================================

function updateProgressAnalytics() {
    if (!curriculumData) return;

    const totalUpperRequired = curriculumData.program.upperDivisionCredits || 60;

    let completedCredits = 0;
    let plannedCredits = 0;
    let eligibleCount = 0;

    curriculumData.courses.forEach(course => {
        const isDone = completedCourses.has(course.code);
        const prereqEval = evaluatePrerequisites(course.prereq, completedCourses);
        const exclusion = checkMutualExclusion(course, completedCourses);

        if (isDone) {
            completedCredits += course.credits;
        } else if (prereqEval.satisfied && !exclusion.isExclusive) {
            eligibleCount++;
        }
    });

    // Count unique planned credits
    const plannedSet = new Set();
    for (const sem in semesterPlan) {
        semesterPlan[sem].forEach(code => plannedSet.add(code));
    }

    plannedSet.forEach(code => {
        const course = curriculumData.courses.find(c => c.code === code);
        if (course && !completedCourses.has(code)) {
            plannedCredits += course.credits;
        }
    });

    const percent = Math.min(100, Math.round((completedCredits / totalUpperRequired) * 100));

    // Update DOM Metrics
    setText('metric-credits-completed', `${completedCredits} / ${totalUpperRequired} cr`);
    setText('metric-credits-planned', `${plannedCredits} cr`);
    setText('metric-eligible-courses', `${eligibleCount} Courses`);
    setText('metric-progress-percent', `${percent}%`);

    const progressBar = document.getElementById('progress-bar-fill');
    if (progressBar) {
        progressBar.style.width = `${percent}%`;
    }
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

// =========================================================
// Presets Logic (Grading & Advising Scenarios)
// =========================================================

function applyPreset(presetType) {
    completedCourses.clear();

    switch (presetType) {
        case 'transfer':
            // Completed foundational math & lower-level programming
            ['MAC1105', 'CGS2100', 'CTS2321', 'COP2800'].forEach(c => completedCourses.add(c));
            break;

        case 'junior':
            // Completed lower division and first junior courses
            ['MAC1105', 'STA2023', 'CGS2100', 'CTS2321', 'CET1112C', 'COP2800', 'CGS2820', 'COP3530', 'CNT4007'].forEach(c => completedCourses.add(c));
            break;

        case 'senior':
            // Completed all core courses, ready for Senior Capstone
            ['MAC1105', 'STA2023', 'CGS2100', 'CTS2321', 'CET1112C', 'COP2800', 'CGS2820', 'COP2805', 'COP3530', 'CNT4007', 'CEN4010', 'COP4813', 'CNT4703', 'CIS4250', 'CTS3348', 'ISM4320', 'CEN4801', 'CIS4510'].forEach(c => completedCourses.add(c));
            break;

        case 'clean':
        default:
            // Fresh slate
            break;
    }

    saveState();
    renderAdvisor();
}

/**
 * Exports current plan as JSON file download
 */
function exportPlanAsJSON() {
    const exportData = {
        student: "Dakota Freed",
        program: curriculumData ? curriculumData.program : "BSIT",
        generatedAt: new Date().toISOString(),
        completedCourses: [...completedCourses],
        semesterPlan: semesterPlan,
        attachedNotes: studentNotes
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BSIT_Course_Plan_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
