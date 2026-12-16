
/* =========================================================
   RESUME STUDIO — COMPLETE JAVASCRIPT
   Compatible with the uploaded resume.html and resume.css

   Features:
   1. 10 resume templates
   2. Seven-step resume form
   3. Multiple education entries
   4. Multiple skills with project uploads
   5. Experience details
   6. Multiple certifications with file uploads
   7. Portfolio links and PDF upload
   8. Autosave and form restoration
   9. IndexedDB storage for uploaded files
   10. Resume preview
   11. Template switching
   12. PDF printing and PNG download
========================================================= */

"use strict";

/* =========================================================
   1. CONSTANTS AND HELPERS
========================================================= */

const STORAGE_KEY = "resumeStudioData_v2";
const DB_NAME = "ResumeStudioAssets";
const DB_VERSION = 1;
const STORE_NAME = "uploads";

const TEMPLATE_NAMES = [
    "ivory-elegance",
    "royal-navy",
    "soft-beige",
    "sage-modern",
    "burgundy-prestige",
    "violet-prestige",
    "olive-classic",
    "rose-minimal",
    "forest-executive",
    "monochrome-elite"
];

const TEMPLATE_LABELS = {
    "ivory-elegance": "Ivory Elegance",
    "royal-navy": "Royal Navy",
    "soft-beige": "Soft Beige",
    "sage-modern": "Sage Modern",
    "burgundy-prestige": "Burgundy Prestige",
    "violet-prestige": "Violet Prestige",
    "olive-classic": "Olive Classic",
    "rose-minimal": "Rose Minimal",
    "forest-executive": "Forest Executive",
    "monochrome-elite": "Monochrome Elite"
};

function getElement(id) {
    return document.getElementById(id);
}

function getValue(id) {
    return getElement(id)?.value.trim() || "";
}

function setValue(id, value) {
    const element = getElement(id);

    if (element) {
        element.value = value || "";
    }
}

function showElement(element, display = "block") {
    if (element) {
        element.style.display = display;
    }
}

function hideElement(element) {
    if (element) {
        element.style.display = "none";
    }
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

function makeId() {
    return (
        Date.now().toString(36) +
        Math.random().toString(36).slice(2, 9)
    );
}

function safeFilename(name) {
    return String(name || "Resume")
        .trim()
        .replace(/[\\/:*?"<>|]/g, "-")
        .replace(/\s+/g, "-") || "Resume";
}

function isValidUrl(value) {
    if (!value) return false;

    try {
        const url = new URL(value);

        return (
            url.protocol === "http:" ||
            url.protocol === "https:"
        );
    } catch {
        return false;
    }
}

function createSafeLink(url, label) {
    if (!isValidUrl(url)) {
        return null;
    }

    const link = document.createElement("a");

    link.href = url;
    link.textContent = label || url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    return link;
}

function clearChildren(element) {
    if (element) {
        element.replaceChildren();
    }
}


/* =========================================================
   2. SCREEN ELEMENTS
========================================================= */

const screens = {
    welcome: getElement("welcomeScreen"),
    templates: getElement("templateScreen"),
    personal: getElement("personalScreen"),
    summary: getElement("summaryScreen"),
    education: getElement("educationScreen"),
    skills: getElement("skillsScreen"),
    experience: getElement("experienceScreen"),
    certifications: getElement("certificationScreen"),
    portfolio: getElement("portfolioScreen"),
    ready: getElement("resumeReadyScreen"),
    preview: getElement("resumePreviewScreen")
};

function showScreen(screenName) {
    Object.values(screens).forEach(function (screen) {
        hideElement(screen);
    });

    const selectedScreen = screens[screenName];

    if (!selectedScreen) {
        console.error("Screen not found:", screenName);
        return;
    }

    showElement(
        selectedScreen,
        screenName === "welcome" ? "flex" : "block"
    );

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    saveState();
}


/* =========================================================
   3. RESUME DATA
========================================================= */

const defaultResumeData = {
    fullName: "",
    role: "",
    email: "",
    phone: "",
    location: "",
    summary: "",

    profilePictureKey: "",
    profilePictureName: "",

    education: [],

    skills: [],

    experience: {
        hasExperience: true,
        role: "",
        organization: "",
        description: "",
        startYear: "",
        endYear: ""
    },

    certifications: [],

    certificationChoice: "",

    portfolio: {
        portfolioUrl: "",
        linkedinUrl: "",
        githubUrl: "",
        otherLinks: "",
        fileKey: "",
        fileName: ""
    },

    selectedTemplate: "ivory-elegance"
};

let resumeData = structuredClone(defaultResumeData);

let selectedTemplate = "ivory-elegance";

const assetUrls = new Map();


/* =========================================================
   4. INDEXED DB — UPLOADED FILE STORAGE

   Files are stored separately from localStorage.
   This prevents large uploads from exceeding localStorage
   limits.
========================================================= */

let databasePromise = null;

function openAssetDatabase() {

    if (databasePromise) {
        return databasePromise;
    }

    databasePromise = new Promise(function (resolve, reject) {

        if (!window.indexedDB) {
            reject(new Error("IndexedDB is not supported."));
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = function (event) {

            const db = event.target.result;

            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };

        request.onsuccess = function () {
            resolve(request.result);
        };

        request.onerror = function () {
            reject(request.error);
        };

    });

    return databasePromise;
}


async function storeUploadedFile(file) {

    if (!file) {
        return "";
    }

    const db = await openAssetDatabase();

    const key = makeId();

    return new Promise(function (resolve, reject) {

        const transaction = db.transaction(
            STORE_NAME,
            "readwrite"
        );

        const store = transaction.objectStore(STORE_NAME);

        store.put(file, key);

        transaction.oncomplete = function () {
            resolve(key);
        };

        transaction.onerror = function () {
            reject(transaction.error);
        };

    });
}


async function getStoredFile(key) {

    if (!key) {
        return null;
    }

    const db = await openAssetDatabase();

    return new Promise(function (resolve, reject) {

        const transaction = db.transaction(
            STORE_NAME,
            "readonly"
        );

        const request = transaction
            .objectStore(STORE_NAME)
            .get(key);

        request.onsuccess = function () {
            resolve(request.result || null);
        };

        request.onerror = function () {
            reject(request.error);
        };

    });
}


async function getStoredFileUrl(key) {

    if (!key) {
        return "";
    }

    if (assetUrls.has(key)) {
        return assetUrls.get(key);
    }

    try {

        const file = await getStoredFile(key);

        if (!file) {
            return "";
        }

        const url = URL.createObjectURL(file);

        assetUrls.set(key, url);

        return url;

    } catch (error) {

        console.error("Could not restore uploaded file:", error);

        return "";
    }
}


/* =========================================================
   5. AUTOSAVE
========================================================= */

function saveState() {

    try {

        collectAllFormData();

        resumeData.selectedTemplate = selectedTemplate;

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(resumeData)
        );

    } catch (error) {

        console.error("Autosave failed:", error);
    }
}


function loadSavedState() {

    try {

        const savedData = localStorage.getItem(STORAGE_KEY);

        if (!savedData) {
            return;
        }

        const parsedData = JSON.parse(savedData);

        resumeData = {
            ...structuredClone(defaultResumeData),
            ...parsedData
        };

        resumeData.experience = {
            ...defaultResumeData.experience,
            ...(parsedData.experience || {})
        };

        resumeData.portfolio = {
            ...defaultResumeData.portfolio,
            ...(parsedData.portfolio || {})
        };

        selectedTemplate =
            TEMPLATE_NAMES.includes(resumeData.selectedTemplate)
                ? resumeData.selectedTemplate
                : "ivory-elegance";

    } catch (error) {

        console.error("Could not restore saved information:", error);

        resumeData = structuredClone(defaultResumeData);
    }
}


/* =========================================================
   6. FILE UPLOAD HANDLING
========================================================= */

async function handleFileUpload(input, callback) {

    const file = input.files?.[0];

    if (!file) {
        return;
    }

    try {

        const key = await storeUploadedFile(file);

        input.dataset.fileKey = key;
        input.dataset.fileName = file.name;

        if (callback) {
            await callback(file, key);
        }

        saveState();

    } catch (error) {

        console.error("File upload failed:", error);

        alert(
            "The file could not be saved. Please try again."
        );
    }
}


function getFileKey(input) {
    return input?.dataset.fileKey || "";
}


function getFileName(input) {

    if (!input) {
        return "";
    }

    return (
        input.files?.[0]?.name ||
        input.dataset.fileName ||
        ""
    );
}


function updateFileLabel(input, selector) {

    const label = input
        ?.closest(".skill-group, .certificate-upload, .certification-entry, .portfolio-upload")
        ?.querySelector(selector);

    if (label) {
        label.textContent =
            getFileName(input) || "No file selected";
    }
}


/* =========================================================
   7. PROFILE PICTURE
========================================================= */

const profilePictureInput = getElement("profilePicture");

if (profilePictureInput) {

    profilePictureInput.addEventListener("change", async function () {

        await handleFileUpload(
            profilePictureInput,
            async function (file, key) {

                resumeData.profilePictureKey = key;
                resumeData.profilePictureName = file.name;
            }
        );

    });
}


/* =========================================================
   8. TEMPLATE SELECTION SCREEN
========================================================= */

const createResumeButton = getElement("createResume");

const continueWithTemplateButton =
    getElement("continueWithTemplate");

const backToWelcomeFromTemplates =
    getElement("backToWelcomeFromTemplates");


if (createResumeButton) {

    createResumeButton.addEventListener("click", function () {

        showScreen("templates");

    });
}


function updateTemplateSelection(templateId) {

    if (!TEMPLATE_NAMES.includes(templateId)) {
        return;
    }

    selectedTemplate = templateId;

    resumeData.selectedTemplate = templateId;

    document.querySelectorAll(".template-card").forEach(
        function (card) {

            const selected =
                card.dataset.template === templateId;

            card.classList.toggle("selected", selected);

            const check = card.querySelector(".template-check");

            if (check) {
                check.textContent = selected
                    ? "✓ Selected"
                    : "Select template";
            }
        }
    );

    const preview = document.querySelector(
        "#resumePreviewScreen .resume-preview"
    );

    if (preview) {
        preview.dataset.template = templateId;
    }

    updateTemplateSwitcher();

    saveState();
}


document.querySelectorAll(".template-card").forEach(
    function (card) {

        card.addEventListener("click", function () {

            updateTemplateSelection(card.dataset.template);

        });
    }
);


if (continueWithTemplateButton) {

    continueWithTemplateButton.addEventListener("click", function () {

        showScreen("personal");

    });
}


if (backToWelcomeFromTemplates) {

    backToWelcomeFromTemplates.addEventListener("click", function () {

        showScreen("welcome");

    });
}


/* =========================================================
   9. PERSONAL INFORMATION
========================================================= */

const personalFields = [
    "fullName",
    "role",
    "email",
    "phone",
    "location"
];


function collectPersonalData() {

    personalFields.forEach(function (id) {

        resumeData[id] = getValue(id);

    });
}


const nextToSummaryButton = getElement("nextToSummary");

const backToWelcomeButton = getElement("backToWelcome");


if (nextToSummaryButton) {

    nextToSummaryButton.addEventListener("click", function () {

        collectPersonalData();

        showScreen("summary");

    });
}


if (backToWelcomeButton) {

    backToWelcomeButton.addEventListener("click", function () {

        showScreen("welcome");

    });
}


/* =========================================================
   10. SUMMARY
========================================================= */

const summaryInput = getElement("summary");
const summaryCount = getElement("summaryCount");

function updateSummaryCount() {

    if (!summaryInput || !summaryCount) {
        return;
    }

    summaryCount.textContent = summaryInput.value.length;
}


if (summaryInput) {

    summaryInput.addEventListener("input", function () {

        resumeData.summary = summaryInput.value;

        updateSummaryCount();

        saveState();

    });
}


const nextToEducationButton = getElement("nextToEducation");
const backToPersonalButton = getElement("backToPersonal");


if (nextToEducationButton) {

    nextToEducationButton.addEventListener("click", function () {

        resumeData.summary = getValue("summary");

        showScreen("education");

    });
}


if (backToPersonalButton) {

    backToPersonalButton.addEventListener("click", function () {

        showScreen("personal");

    });
}


/* =========================================================
   11. EDUCATION FIELD SYSTEM
========================================================= */

const educationList = getElement("educationList");

const addQualificationButton = getElement("addQualification");


function addEducationExtraFields(entry) {

    // Custom degree input for "Other" degree choices.

    let customGroup = entry.querySelector(".degree-custom-group");

    if (!customGroup) {

        customGroup = createElement(
            "div",
            "form-group degree-custom-group"
        );

        customGroup.style.display = "none";

        const label = createElement(
            "label",
            "",
            "Write your degree / program"
        );

        const input = createElement(
            "input",
            "degree-custom"
        );

        input.type = "text";
        input.placeholder = "Enter your degree name";

        customGroup.append(label, input);

        const degreeGroup = entry.querySelector(".degree-group");

        if (degreeGroup) {
            degreeGroup.after(customGroup);
        }
    }


    // Optional stream for school and technical qualifications.

    let streamGroup = entry.querySelector(".stream-group");

    if (!streamGroup) {

        streamGroup = createElement(
            "div",
            "form-group stream-group"
        );

        streamGroup.style.display = "none";

        const label = createElement(
            "label",
            "",
            "Stream (Optional)"
        );

        const input = createElement(
            "input",
            "education-stream"
        );

        input.type = "text";
        input.placeholder =
            "Example: Science / Commerce / Arts";

        streamGroup.append(label, input);

        const specializationGroup =
            entry.querySelector(".specialization-group");

        const diplomaGroup =
            entry.querySelector(".diploma-name-group");

        const anchor = diplomaGroup || specializationGroup;

        if (anchor) {
            anchor.after(streamGroup);
        } else {
            entry.appendChild(streamGroup);
        }
    }
}


function populateDegreeOptions(entry) {

    const degreeProgram =
        entry.querySelector(".degree-program");

    if (!degreeProgram) {
        return;
    }

    const educationType =
        entry.querySelector(".education-type")?.value;

    const currentValue = degreeProgram.value;

    degreeProgram.replaceChildren();

    const placeholder = document.createElement("option");

    placeholder.value = "";
    placeholder.textContent = "Select degree / program";

    degreeProgram.appendChild(placeholder);

    let options = [];

    if (educationType === "UG / Bachelor's Degree") {

        options = [
            "B.Tech",
            "B.E.",
            "BCA",
            "B.Sc.",
            "BBA",
            "BA",
            "B.Com",
            "Other Bachelor's Degree"
        ];

    } else if (educationType === "PG / Master's Degree") {

        options = [
            "M.Tech",
            "M.E.",
            "MCA",
            "M.Sc.",
            "MBA",
            "MA",
            "M.Com",
            "Other Master's Degree"
        ];
    }

    options.forEach(function (optionText) {

        const option = document.createElement("option");

        option.value = optionText;
        option.textContent = optionText;

        degreeProgram.appendChild(option);
    });

    if (options.includes(currentValue)) {
        degreeProgram.value = currentValue;
    }
}


function updateEducationFields(entry) {

    const type = entry.querySelector(".education-type")?.value || "";

    const degreeGroup = entry.querySelector(".degree-group");
    const degreeProgram = entry.querySelector(".degree-program");

    const customGroup = entry.querySelector(".degree-custom-group");

    const specializationGroup =
        entry.querySelector(".specialization-group");

    const diplomaGroup =
        entry.querySelector(".diploma-name-group");

    const otherGroup =
        entry.querySelector(".other-education-group");

    const streamGroup =
        entry.querySelector(".stream-group");

    const completionGroup =
        entry.querySelector(".completion-group");

    const stillStudying =
        entry.querySelector(".still-studying");


    const isUG = type === "UG / Bachelor's Degree";

    const isPG = type === "PG / Master's Degree";

    const isSchool = type === "10th" || type === "12th";

    const isDiploma = type === "Diploma";

    const isPolytechnic = type === "Polytechnic";

    const isOther = type === "Other";


    if (degreeGroup) {

        showElement(
            degreeGroup,
            isUG || isPG ? "block" : "none"
        );

    }

    if (isUG || isPG) {

        populateDegreeOptions(entry);

    } else if (degreeProgram) {

        degreeProgram.value = "";
    }


    if (specializationGroup) {

        showElement(
            specializationGroup,
            isUG || isPG || isPolytechnic ? "block" : "none"
        );
    }


    if (diplomaGroup) {

        showElement(
            diplomaGroup,
            isDiploma ? "block" : "none"
        );
    }


    if (otherGroup) {

        showElement(
            otherGroup,
            isOther ? "block" : "none"
        );
    }


    const degreeValue = degreeProgram?.value || "";

    const isCustomDegree =
        degreeValue.toLowerCase().includes("other");

    if (customGroup) {

        showElement(
            customGroup,
            isCustomDegree ? "block" : "none"
        );
    }


    if (streamGroup) {

        showElement(
            streamGroup,
            isSchool || isPolytechnic ? "block" : "none"
        );
    }


    if (completionGroup && stillStudying) {

        showElement(
            completionGroup,
            stillStudying.checked ? "none" : "block"
        );
    }
}


function setupEducationEntry(entry) {

    addEducationExtraFields(entry);

    const typeInput = entry.querySelector(".education-type");

    const stillStudying =
        entry.querySelector(".still-studying");

    const degreeProgram =
        entry.querySelector(".degree-program");


    if (typeInput) {

        typeInput.addEventListener("change", function () {

            updateEducationFields(entry);

            saveState();

        });
    }


    if (stillStudying) {

        stillStudying.addEventListener("change", function () {

            updateEducationFields(entry);

            saveState();

        });
    }


    if (degreeProgram) {

        degreeProgram.addEventListener("change", function () {

            updateEducationFields(entry);

            saveState();

        });
    }


    updateEducationFields(entry);
}


function clearEducationEntry(entry) {

    entry.querySelectorAll("input").forEach(function (input) {

        if (input.type === "checkbox") {
            input.checked = false;
        } else {
            input.value = "";
        }

        delete input.dataset.fileKey;
        delete input.dataset.fileName;
    });

    entry.querySelectorAll("select").forEach(function (select) {

        select.selectedIndex = 0;

    });
}


function addEducationEntry(data = {}) {

    if (!educationList) {
        return null;
    }

    const firstEntry =
        educationList.querySelector(".education-entry");

    if (!firstEntry) {
        return null;
    }

    const entry = firstEntry.cloneNode(true);

    clearEducationEntry(entry);

    entry.dataset.entryId = data.id || makeId();

    let removeButton = entry.querySelector(".remove-qualification");

    if (!removeButton) {

        removeButton = createElement(
            "button",
            "remove-qualification",
            "×"
        );

        removeButton.type = "button";
        removeButton.setAttribute(
            "aria-label",
            "Remove education entry"
        );

        entry.prepend(removeButton);
    }

    removeButton.addEventListener("click", function () {

        entry.remove();

        saveState();

    });

    educationList.appendChild(entry);

    setupEducationEntry(entry);

    if (data) {
        fillEducationEntry(entry, data);
    }

    return entry;
}


function fillEducationEntry(entry, data) {

    const values = {
        ".education-type": data.educationType,
        ".other-education": data.otherEducation,
        ".degree-program": data.degreeProgram,
        ".degree-custom": data.degreeCustom,
        ".specialization": data.specialization,
        ".diploma-name": data.diplomaName,
        ".school-university": data.schoolUniversity,
        ".percentage-gpa": data.percentageGpa,
        ".education-stream": data.stream,
        ".completion-year": data.completionYear
    };

    Object.entries(values).forEach(function ([selector, value]) {

        const input = entry.querySelector(selector);

        if (input && value !== undefined) {
            input.value = value || "";
        }
    });

    const stillStudying =
        entry.querySelector(".still-studying");

    if (stillStudying) {
        stillStudying.checked = Boolean(data.stillStudying);
    }

    updateEducationFields(entry);
}


function collectEducationData() {

    resumeData.education = [];

    document.querySelectorAll(".education-entry").forEach(
        function (entry) {

            const data = {

                id: entry.dataset.entryId || makeId(),

                educationType:
                    entry.querySelector(".education-type")?.value || "",

                otherEducation:
                    entry.querySelector(".other-education")?.value.trim() || "",

                degreeProgram:
                    entry.querySelector(".degree-program")?.value || "",

                degreeCustom:
                    entry.querySelector(".degree-custom")?.value.trim() || "",

                specialization:
                    entry.querySelector(".specialization")?.value.trim() || "",

                diplomaName:
                    entry.querySelector(".diploma-name")?.value.trim() || "",

                schoolUniversity:
                    entry.querySelector(".school-university")?.value.trim() || "",

                percentageGpa:
                    entry.querySelector(".percentage-gpa")?.value.trim() || "",

                stream:
                    entry.querySelector(".education-stream")?.value.trim() || "",

                stillStudying:
                    Boolean(entry.querySelector(".still-studying")?.checked),

                completionYear:
                    entry.querySelector(".completion-year")?.value.trim() || ""
            };


            const hasData = Object.entries(data).some(
                function ([key, value]) {

                    if (key === "id") return false;

                    if (typeof value === "boolean") {
                        return value;
                    }

                    return String(value).trim() !== "";
                }
            );

            if (hasData) {
                resumeData.education.push(data);
            }
        }
    );
}


if (educationList) {

    educationList.querySelectorAll(".education-entry").forEach(
        setupEducationEntry
    );
}


if (addQualificationButton) {

    addQualificationButton.addEventListener("click", function () {

        addEducationEntry();

        saveState();

    });
}


const nextToSkillsButton = getElement("nextToSkills");
const backToSummaryButton = getElement("backToSummary");


if (nextToSkillsButton) {

    nextToSkillsButton.addEventListener("click", function () {

        collectEducationData();

        showScreen("skills");

    });
}


if (backToSummaryButton) {

    backToSummaryButton.addEventListener("click", function () {

        showScreen("summary");

    });
}


/* =========================================================
   12. SKILLS AND PROJECT UPLOADS
========================================================= */

const skillsList = getElement("skillsList");

const addSkillButton = getElement("addSkill");


function createSkillEntry(data = {}) {

    const group = createElement(
        "div",
        "form-group skill-group"
    );

    group.dataset.entryId = data.id || makeId();

    const label = createElement("label", "", "Skill");

    const input = createElement("input", "skill-input");

    input.type = "text";
    input.placeholder = "Example: JavaScript";
    input.value = data.name || "";


    const uploadBox = createElement(
        "div",
        "skill-project-upload"
    );

    const uploadLabel = createElement(
        "label",
        "",
        "Add Project"
    );

    const fileInput = createElement(
        "input",
        "skill-project-file"
    );

    fileInput.type = "file";

    const fileName = createElement(
        "p",
        "skill-project-file-name",
        data.projectFileName || "No file selected"
    );


    const removeButton = createElement(
        "button",
        "remove-skill",
        "REMOVE SKILL"
    );

    removeButton.type = "button";

    removeButton.addEventListener("click", function () {

        group.remove();

        saveState();

    });


    uploadBox.append(
        uploadLabel,
        fileInput,
        fileName
    );

    group.append(
        label,
        input,
        uploadBox,
        removeButton
    );

    if (data.projectFileKey) {

        fileInput.dataset.fileKey = data.projectFileKey;

        fileInput.dataset.fileName =
            data.projectFileName || "";
    }


    fileInput.addEventListener("change", async function () {

        await handleFileUpload(
            fileInput,
            async function (file) {

                fileName.textContent = file.name;

            }
        );

    });

    input.addEventListener("input", saveState);

    return group;
}


function addSkillEntry(data = {}) {

    if (!skillsList) {
        return;
    }

    const group = createSkillEntry(data);

    skillsList.appendChild(group);

    return group;
}


// Convert the first HTML skill group into the same structure.

function setupFirstSkillEntry() {

    if (!skillsList) {
        return;
    }

    const first = skillsList.querySelector(".skill-group");

    if (!first) {
        addSkillEntry();
        return;
    }

    const input = first.querySelector(".skill-input");

    const fileInput = first.querySelector(".skill-project-file");

    const fileName = first.querySelector(".skill-project-file-name");


    if (input) {
        input.addEventListener("input", saveState);
    }


    if (fileInput) {

        fileInput.addEventListener("change", async function () {

            await handleFileUpload(
                fileInput,
                async function (file) {

                    if (fileName) {
                        fileName.textContent = file.name;
                    }

                }
            );

        });
    }


    if (!first.querySelector(".remove-skill")) {

        const removeButton = createElement(
            "button",
            "remove-skill",
            "REMOVE SKILL"
        );

        removeButton.type = "button";

        removeButton.addEventListener("click", function () {

            if (skillsList.querySelectorAll(".skill-group").length > 1) {

                first.remove();

                saveState();

            } else {

                input.value = "";

                fileInput.value = "";

                delete fileInput.dataset.fileKey;

                if (fileName) {
                    fileName.textContent = "No file selected";
                }

                saveState();
            }
        });

        first.appendChild(removeButton);
    }
}


setupFirstSkillEntry();


if (addSkillButton) {

    addSkillButton.addEventListener("click", function () {

        addSkillEntry();

        saveState();

    });
}


function collectSkillsData() {

    resumeData.skills = [];

    document.querySelectorAll(".skill-group").forEach(
        function (group) {

            const input = group.querySelector(".skill-input");

            const fileInput =
                group.querySelector(".skill-project-file");

            const name = input?.value.trim() || "";

            const projectFileKey = getFileKey(fileInput);

            const projectFileName = getFileName(fileInput);


            if (name || projectFileKey) {

                resumeData.skills.push({

                    id: group.dataset.entryId || makeId(),

                    name: name,

                    projectFileKey: projectFileKey,

                    projectFileName: projectFileName

                });
            }
        }
    );
}


const nextToProjectsButton = getElement("nextToProjects");

const backToEducationButton = getElement("backToEducation");


if (nextToProjectsButton) {

    nextToProjectsButton.addEventListener("click", function () {

        collectSkillsData();

        showScreen("experience");

    });
}


if (backToEducationButton) {

    backToEducationButton.addEventListener("click", function () {

        showScreen("education");

    });
}


/* =========================================================
   13. EXPERIENCE
========================================================= */

const noExperienceCheckbox = getElement("noExperience");

const experienceFields = getElement("experienceFields");


function updateExperienceState() {

    const noExperience =
        Boolean(noExperienceCheckbox?.checked);

    resumeData.experience.hasExperience = !noExperience;

    if (experienceFields) {

        experienceFields.classList.toggle(
            "disabled",
            noExperience
        );

        experienceFields.querySelectorAll("input, textarea").forEach(
            function (input) {

                input.disabled = noExperience;

            }
        );
    }

    saveState();
}


if (noExperienceCheckbox) {

    noExperienceCheckbox.addEventListener(
        "change",
        updateExperienceState
    );
}


function collectExperienceData() {

    resumeData.experience = {

        hasExperience: !Boolean(noExperienceCheckbox?.checked),

        role: getValue("experienceRole"),

        organization: getValue("organization"),

        description: getValue("experienceDescription"),

        startYear: getValue("startYear"),

        endYear: getValue("endYear")
    };
}


const nextToCertificationsButton =
    getElement("nextToCertifications");

const backToSkillsButton = getElement("backToSkills");


if (nextToCertificationsButton) {

    nextToCertificationsButton.addEventListener("click", function () {

        collectExperienceData();

        showScreen("certifications");

    });
}


if (backToSkillsButton) {

    backToSkillsButton.addEventListener("click", function () {

        showScreen("skills");

    });
}


/* =========================================================
   14. CERTIFICATIONS
========================================================= */

const certificationFields = getElement("certificationFields");

const certificationYesButton = getElement("certificationYes");

const certificationNoButton = getElement("certificationNo");

const noCertificationMessage =
    getElement("noCertificationMessage");

const generateResumeButton = getElement("generateResume");

const addCertificationButton =
    getElement("addCertification");


let additionalCertificationContainer = null;


function setupCertificationContainer() {

    if (!certificationFields || additionalCertificationContainer) {
        return;
    }

    additionalCertificationContainer = createElement(
        "div",
        "additional-certification-entries"
    );

    if (addCertificationButton) {

        certificationFields.insertBefore(
            additionalCertificationContainer,
            addCertificationButton
        );
    } else {

        certificationFields.appendChild(
            additionalCertificationContainer
        );
    }
}


function setCertificationChoice(choice) {

    resumeData.certificationChoice = choice;

    if (certificationYesButton) {

        certificationYesButton.classList.toggle(
            "selected",
            choice === "yes"
        );
    }

    if (certificationNoButton) {

        certificationNoButton.classList.toggle(
            "selected",
            choice === "no"
        );
    }


    if (choice === "yes") {

        showElement(certificationFields, "block");

        hideElement(noCertificationMessage);

        showElement(generateResumeButton, "inline-block");

    } else if (choice === "no") {

        hideElement(certificationFields);

        showElement(noCertificationMessage, "block");

        showElement(generateResumeButton, "inline-block");

        resumeData.certifications = [];

    }

    saveState();
}


if (certificationYesButton) {

    certificationYesButton.addEventListener("click", function () {

        setCertificationChoice("yes");

    });
}


if (certificationNoButton) {

    certificationNoButton.addEventListener("click", function () {

        setCertificationChoice("no");

    });
}


function createCertificationEntry(data = {}) {

    const entry = createElement(
        "div",
        "certification-entry"
    );

    entry.dataset.entryId = data.id || makeId();


    const header = createElement(
        "div",
        "certification-entry-header"
    );

    const title = createElement(
        "span",
        "",
        "Additional Certification"
    );

    const removeButton = createElement(
        "button",
        "remove-certification",
        "×"
    );

    removeButton.type = "button";

    removeButton.addEventListener("click", function () {

        entry.remove();

        saveState();

    });

    header.append(title, removeButton);


    function createField(labelText, className, placeholder) {

        const group = createElement(
            "div",
            "form-group"
        );

        const label = createElement(
            "label",
            "",
            labelText
        );

        const input = createElement(
            "input",
            className
        );

        input.type = "text";
        input.placeholder = placeholder || "";
        input.value = data[className] || "";

        group.append(label, input);

        return group;
    }


    const nameGroup = createField(
        "Certificate Name",
        "cert-name",
        "Example: Responsive Web Design"
    );

    const organizationGroup = createField(
        "Issuing Organization",
        "cert-organization",
        "Example: freeCodeCamp"
    );

    const yearGroup = createField(
        "Year",
        "cert-year",
        "2026"
    );


    const uploadBox = createElement(
        "div",
        "certificate-upload"
    );

    const uploadLabel = createElement(
        "label",
        "",
        "Upload Certificate (PDF or Image)"
    );

    const fileInput = createElement(
        "input",
        "cert-file"
    );

    fileInput.type = "file";
    fileInput.accept = ".pdf,image/*";

    const fileName = createElement(
        "p",
        "certificate-file-name",
        data.fileName || "No file selected"
    );

    uploadBox.append(
        uploadLabel,
        fileInput,
        fileName
    );


    if (data.fileKey) {

        fileInput.dataset.fileKey = data.fileKey;

        fileInput.dataset.fileName = data.fileName || "";
    }


    fileInput.addEventListener("change", async function () {

        await handleFileUpload(
            fileInput,
            async function (file) {

                fileName.textContent = file.name;

            }
        );

    });


    entry.append(
        header,
        nameGroup,
        organizationGroup,
        yearGroup,
        uploadBox
    );

    return entry;
}


function setupFirstCertificationEntry() {

    setupCertificationContainer();

    if (!certificationFields) {
        return;
    }

    const nameInput = getElement("certificateName");

    const organizationInput =
        getElement("issuingOrganization");

    const yearInput = getElement("certificateYear");

    const fileInput = getElement("certificateFile");

    const fileName = certificationFields.querySelector(
        ".certificate-file-name"
    );


    if (fileInput) {

        fileInput.addEventListener("change", async function () {

            await handleFileUpload(
                fileInput,
                async function (file) {

                    if (fileName) {
                        fileName.textContent = file.name;
                    }

                }
            );

        });
    }


    [nameInput, organizationInput, yearInput].forEach(
        function (input) {

            input?.addEventListener("input", saveState);

        }
    );
}


setupFirstCertificationEntry();


if (addCertificationButton) {

    addCertificationButton.addEventListener("click", function () {

        setupCertificationContainer();

        const entry = createCertificationEntry();

        additionalCertificationContainer.appendChild(entry);

        saveState();

    });
}


function collectCertificationData() {

    resumeData.certifications = [];

    if (resumeData.certificationChoice !== "yes") {
        return;
    }


    // First certification.

    const first = {

        id: "first-certification",

        name: getValue("certificateName"),

        organization: getValue("issuingOrganization"),

        year: getValue("certificateYear"),

        fileKey: getFileKey(getElement("certificateFile")),

        fileName: getFileName(getElement("certificateFile"))
    };


    if (
        first.name ||
        first.organization ||
        first.year ||
        first.fileKey
    ) {

        resumeData.certifications.push(first);
    }


    // Additional certifications.

    document.querySelectorAll(
        ".additional-certification-entries .certification-entry"
    ).forEach(function (entry) {

        const data = {

            id: entry.dataset.entryId || makeId(),

            name:
                entry.querySelector(".cert-name")?.value.trim() || "",

            organization:
                entry.querySelector(".cert-organization")?.value.trim() || "",

            year:
                entry.querySelector(".cert-year")?.value.trim() || "",

            fileKey:
                getFileKey(entry.querySelector(".cert-file")),

            fileName:
                getFileName(entry.querySelector(".cert-file"))
        };


        if (
            data.name ||
            data.organization ||
            data.year ||
            data.fileKey
        ) {

            resumeData.certifications.push(data);
        }
    });
}


const backToExperienceButton = getElement("backToExperience");


if (backToExperienceButton) {

    backToExperienceButton.addEventListener("click", function () {

        showScreen("experience");

    });
}


/* =========================================================
   15. PORTFOLIO SCREEN
========================================================= */

const portfolioUrlInput = getElement("portfolioUrl");

const linkedinUrlInput = getElement("linkedinUrl");

const githubUrlInput = getElement("githubUrl");

const otherLinksInput = getElement("otherLinks");

const portfolioFileInput = getElement("portfolioFile");

const portfolioFileName =
    document.querySelector(".portfolio-file-name");

const backToCertificationFromPortfolio =
    getElement("backToCertificationFromPortfolio");

const generateResumeFromPortfolio =
    getElement("generateResumeFromPortfolio");


function collectPortfolioData() {

    resumeData.portfolio = {

        portfolioUrl: getValue("portfolioUrl"),

        linkedinUrl: getValue("linkedinUrl"),

        githubUrl: getValue("githubUrl"),

        otherLinks: getValue("otherLinks"),

        fileKey: getFileKey(portfolioFileInput),

        fileName: getFileName(portfolioFileInput)
    };
}


if (portfolioFileInput) {

    portfolioFileInput.addEventListener("change", async function () {

        const file = portfolioFileInput.files?.[0];

        if (!file) {
            return;
        }

        if (file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")) {

            alert("Please select a PDF file for your portfolio.");

            portfolioFileInput.value = "";

            return;
        }

        await handleFileUpload(
            portfolioFileInput,
            async function (uploadedFile) {

                if (portfolioFileName) {
                    portfolioFileName.textContent =
                        uploadedFile.name;
                }

            }
        );

    });
}


[
    portfolioUrlInput,
    linkedinUrlInput,
    githubUrlInput,
    otherLinksInput
].forEach(function (input) {

    input?.addEventListener("input", saveState);

});


if (backToCertificationFromPortfolio) {

    backToCertificationFromPortfolio.addEventListener(
        "click",
        function () {

            showScreen("certifications");

        }
    );
}


/* =========================================================
   16. CERTIFICATION → PORTFOLIO
========================================================= */

if (generateResumeButton) {

    generateResumeButton.addEventListener("click", function () {

        collectCertificationData();

        if (!resumeData.certificationChoice) {

            alert("Please select YES or NO before continuing.");

            return;
        }

        showScreen("portfolio");

    });
}


/* =========================================================
   17. COLLECT ALL FORM DATA
========================================================= */

function collectAllFormData() {

    collectPersonalData();

    resumeData.summary = getValue("summary");

    collectEducationData();

    collectSkillsData();

    collectExperienceData();

    collectCertificationData();

    collectPortfolioData();

    resumeData.selectedTemplate = selectedTemplate;
}


/* =========================================================
   18. GENERATE RESUME
========================================================= */

if (generateResumeFromPortfolio) {

    generateResumeFromPortfolio.addEventListener(
        "click",
        async function () {

            collectAllFormData();

            saveState();

            showScreen("ready");

        }
    );
}


/* =========================================================
   19. READY SCREEN
========================================================= */

const openResumeButton = getElement("openResume");

const backToCertificationButton =
    getElement("backToCertification");


if (openResumeButton) {

    openResumeButton.addEventListener("click", async function () {

        collectAllFormData();

        await renderResume();

        showScreen("preview");

        updateTemplateSelection(selectedTemplate);

    });
}


if (backToCertificationButton) {

    backToCertificationButton.addEventListener("click", function () {

        showScreen("portfolio");

    });
}


/* =========================================================
   20. RESUME PREVIEW HELPERS
========================================================= */

function addResumeItem(container, title, details = []) {

    const item = createElement(
        "div",
        "resume-item"
    );

    if (title) {

        const heading = createElement(
            "h4",
            "resume-item-title",
            title
        );

        item.appendChild(heading);
    }

    details.forEach(function (detail) {

        if (!detail) return;

        const paragraph = createElement(
            "p",
            "resume-item-description",
            detail
        );

        item.appendChild(paragraph);
    });

    container.appendChild(item);

    return item;
}


async function appendFileLink(container, key, label, fileName) {

    if (!key) {
        return;
    }

    const url = await getStoredFileUrl(key);

    if (!url) {
        return;
    }

    const link = document.createElement("a");

    link.href = url;

    link.textContent =
        label || ("View " + (fileName || "File"));

    link.target = "_blank";

    link.rel = "noopener noreferrer";

    link.className = "preview-document-link";

    container.appendChild(link);
}


function setPreviewText(id, value, fallback = "") {

    const element = getElement(id);

    if (!element) {
        return;
    }

    element.textContent = value || fallback;
}


/* =========================================================
   21. PREVIEW — PERSONAL INFORMATION
========================================================= */

async function renderPersonalPreview() {

    setPreviewText(
        "previewName",
        resumeData.fullName,
        "YOUR NAME"
    );

    setPreviewText(
        "previewRole",
        resumeData.role,
        "Your Role"
    );


    const contact = [
        resumeData.email,
        resumeData.phone,
        resumeData.location
    ].filter(Boolean);

    setPreviewText(
        "previewContact",
        contact.join(" • "),
        ""
    );


    const pictureBox = getElement("previewPictureBox");

    const picture = getElement("previewPicture");

    if (
        resumeData.profilePictureKey &&
        pictureBox &&
        picture
    ) {

        const imageUrl = await getStoredFileUrl(
            resumeData.profilePictureKey
        );

        if (imageUrl) {

            picture.src = imageUrl;

            showElement(pictureBox, "block");

        } else {

            hideElement(pictureBox);
        }

    } else {

        hideElement(pictureBox);
    }
}


/* =========================================================
   22. PREVIEW — SUMMARY
========================================================= */

function renderSummaryPreview() {

    setPreviewText(
        "previewSummary",
        resumeData.summary,
        "No profile summary added."
    );
}


/* =========================================================
   23. PREVIEW — EDUCATION
========================================================= */

function renderEducationPreview() {

    const container = getElement("previewEducation");

    if (!container) return;

    clearChildren(container);

    if (!resumeData.education.length) {

        container.textContent = "No education details added.";

        return;
    }


    resumeData.education.forEach(function (education) {

        let qualification =
            education.educationType || "";

        if (
            qualification === "Diploma" &&
            education.diplomaName
        ) {

            qualification += " — " + education.diplomaName;

        } else if (
            qualification === "Other" &&
            education.otherEducation
        ) {

            qualification = education.otherEducation;

        } else if (
            education.degreeCustom
        ) {

            qualification += " — " + education.degreeCustom;

        } else if (
            education.degreeProgram
        ) {

            qualification += " — " + education.degreeProgram;
        }


        const item = createElement(
            "div",
            "resume-item"
        );

        const heading = createElement(
            "h4",
            "resume-item-title",
            qualification || "Qualification"
        );

        item.appendChild(heading);


        if (education.specialization) {

            item.appendChild(
                createElement(
                    "p",
                    "resume-item-description",
                    education.specialization
                )
            );
        }


        if (education.schoolUniversity) {

            item.appendChild(
                createElement(
                    "p",
                    "resume-item-description",
                    education.schoolUniversity
                )
            );
        }


        if (education.stream) {

            item.appendChild(
                createElement(
                    "p",
                    "resume-item-description",
                    "Stream: " + education.stream
                )
            );
        }


        if (education.percentageGpa) {

            item.appendChild(
                createElement(
                    "p",
                    "resume-item-description",
                    education.percentageGpa
                )
            );
        }


        const yearText = education.stillStudying
            ? "Currently studying"
            : education.completionYear;

        if (yearText) {

            item.appendChild(
                createElement(
                    "p",
                    "resume-item-description",
                    yearText
                )
            );
        }

        container.appendChild(item);

    });
}


/* =========================================================
   24. PREVIEW — SKILLS
========================================================= */

function renderSkillsPreview() {

    const container = getElement("previewSkills");

    if (!container) return;

    clearChildren(container);

    const skills = resumeData.skills.filter(
        skill => skill.name
    );

    if (!skills.length) {

        container.textContent = "No skills added.";

        return;
    }


    const chipList = createElement(
        "div",
        "resume-chip-list"
    );

    skills.forEach(function (skill) {

        const chip = createElement(
            "span",
            "resume-chip",
            skill.name
        );

        chipList.appendChild(chip);

    });

    container.appendChild(chipList);
}


/* =========================================================
   25. PREVIEW — PROJECTS
========================================================= */

async function renderProjectsPreview() {

    const container = getElement("previewProjects");

    const section = getElement("previewProjectsSection");

    if (!container) return;

    clearChildren(container);

    const projects = resumeData.skills.filter(
        skill => skill.projectFileKey
    );

    if (!projects.length) {

        if (section) {
            section.classList.add("resume-empty");
        }

        return;
    }

    if (section) {
        section.classList.remove("resume-empty");
    }


    for (const skill of projects) {

        const item = createElement(
            "div",
            "resume-item"
        );

        if (skill.name) {

            item.appendChild(
                createElement(
                    "h4",
                    "resume-item-title",
                    skill.name + " Project"
                )
            );
        }

        await appendFileLink(
            item,
            skill.projectFileKey,
            "View Project: " + (
                skill.projectFileName || "Project File"
            ),
            skill.projectFileName
        );

        container.appendChild(item);
    }
}


/* =========================================================
   26. PREVIEW — EXPERIENCE
========================================================= */

function renderExperiencePreview() {

    const container = getElement("previewExperience");

    if (!container) return;

    clearChildren(container);

    const experience = resumeData.experience;

    if (!experience.hasExperience) {

        container.textContent =
            "No professional experience yet.";

        return;
    }


    const hasData = [
        experience.role,
        experience.organization,
        experience.description,
        experience.startYear,
        experience.endYear
    ].some(Boolean);


    if (!hasData) {

        container.textContent =
            "No experience details added.";

        return;
    }


    const item = createElement(
        "div",
        "resume-item"
    );


    if (experience.role) {

        item.appendChild(
            createElement(
                "h4",
                "resume-item-title",
                experience.role
            )
        );
    }


    if (experience.organization) {

        item.appendChild(
            createElement(
                "p",
                "resume-item-description",
                experience.organization
            )
        );
    }


    const dates = [
        experience.startYear,
        experience.endYear
    ].filter(Boolean).join(" – ");

    if (dates) {

        item.appendChild(
            createElement(
                "p",
                "resume-item-description",
                dates
            )
        );
    }


    if (experience.description) {

        item.appendChild(
            createElement(
                "p",
                "resume-item-description",
                experience.description
            )
        );
    }

    container.appendChild(item);
}


/* =========================================================
   27. PREVIEW — CERTIFICATIONS
========================================================= */

async function renderCertificationsPreview() {

    const container = getElement("previewCertifications");

    if (!container) return;

    clearChildren(container);

    if (!resumeData.certifications.length) {

        container.textContent = "No certifications added.";

        return;
    }


    for (const certification of resumeData.certifications) {

        const item = createElement(
            "div",
            "resume-item"
        );

        if (certification.name) {

            item.appendChild(
                createElement(
                    "h4",
                    "resume-item-title",
                    certification.name
                )
            );
        }


        if (certification.organization) {

            item.appendChild(
                createElement(
                    "p",
                    "resume-item-description",
                    certification.organization
                )
            );
        }


        if (certification.year) {

            item.appendChild(
                createElement(
                    "p",
                    "resume-item-description",
                    certification.year
                )
            );
        }


        if (certification.fileKey) {

            await appendFileLink(
                item,
                certification.fileKey,
                "View Certificate",
                certification.fileName
            );
        }

        container.appendChild(item);
    }
}


/* =========================================================
   28. PREVIEW — PORTFOLIO AND PROFESSIONAL LINKS
========================================================= */

async function renderPortfolioPreview() {

    const preview = document.querySelector(
        "#resumePreviewScreen .resume-preview"
    );

    if (!preview) return;


    let section = getElement("previewPortfolioSection");

    if (!section) {

        section = createElement(
            "div",
            "resume-section"
        );

        section.id = "previewPortfolioSection";

        const heading = createElement(
            "h3",
            "",
            "PORTFOLIO & PROFESSIONAL LINKS"
        );

        const content = createElement(
            "div",
            "",
            ""
        );

        content.id = "previewPortfolio";

        section.append(heading, content);

        preview.appendChild(section);
    }


    const container = getElement("previewPortfolio");

    clearChildren(container);

    const portfolio = resumeData.portfolio;

    const links = [
        ["Portfolio", portfolio.portfolioUrl],
        ["LinkedIn", portfolio.linkedinUrl],
        ["GitHub", portfolio.githubUrl]
    ];


    links.forEach(function ([label, url]) {

        if (!url) return;

        const link = createSafeLink(url, label);

        if (link) {
            container.appendChild(link);
            container.appendChild(document.createTextNode(" "));
        }
    });


    if (portfolio.otherLinks) {

        portfolio.otherLinks
            .split(/\r?\n/)
            .map(value => value.trim())
            .filter(Boolean)
            .forEach(function (url) {

                const link = createSafeLink(url, url);

                if (link) {
                    container.appendChild(link);
                    container.appendChild(
                        document.createElement("br")
                    );
                }
            });
    }


    if (portfolio.fileKey) {

        await appendFileLink(
            container,
            portfolio.fileKey,
            "View Portfolio PDF",
            portfolio.fileName
        );
    }


    if (!container.children.length) {

        section.classList.add("resume-empty");

    } else {

        section.classList.remove("resume-empty");
    }
}


/* =========================================================
   29. RENDER COMPLETE RESUME
========================================================= */

async function renderResume() {

    collectAllFormData();

    await renderPersonalPreview();

    renderSummaryPreview();

    renderEducationPreview();

    renderSkillsPreview();

    await renderProjectsPreview();

    renderExperiencePreview();

    await renderCertificationsPreview();

    await renderPortfolioPreview();

    const preview = document.querySelector(
        "#resumePreviewScreen .resume-preview"
    );

    if (preview) {
        preview.dataset.template = selectedTemplate;
    }

    updateTemplateSwitcher();

    saveState();
}


/* =========================================================
   30. TEMPLATE SWITCHER INSIDE FINAL PREVIEW
========================================================= */

function createTemplateSwitcher() {

    const previewScreen = screens.preview;

    if (!previewScreen) return;

    if (getElement("resumeTemplateSwitcher")) {
        return;
    }


    const switcher = createElement(
        "div",
        "template-switcher"
    );

    switcher.id = "resumeTemplateSwitcher";


    const panel = createElement(
        "div",
        "template-switcher-panel"
    );

    const heading = createElement(
        "h3",
        "",
        "Change Resume Template"
    );

    const grid = createElement(
        "div",
        "template-switcher-grid"
    );


    TEMPLATE_NAMES.forEach(function (templateId) {

        const button = createElement(
            "button",
            "template-switch-option",
            TEMPLATE_LABELS[templateId]
        );

        button.type = "button";

        button.dataset.template = templateId;

        button.addEventListener("click", function () {

            updateTemplateSelection(templateId);

        });

        grid.appendChild(button);
    });


    panel.append(heading, grid);

    switcher.appendChild(panel);


    const intro = previewScreen.querySelector(".form-intro");

    if (intro) {
        intro.after(switcher);
    } else {
        previewScreen.prepend(switcher);
    }
}


function updateTemplateSwitcher() {

    document.querySelectorAll(
        ".template-switch-option"
    ).forEach(function (button) {

        const active =
            button.dataset.template === selectedTemplate;

        button.classList.toggle("active", active);

    });


    const preview = document.querySelector(
        "#resumePreviewScreen .resume-preview"
    );

    if (preview) {
        preview.dataset.template = selectedTemplate;
    }
}


createTemplateSwitcher();


/* =========================================================
   31. BACK TO GENERATED SCREEN
========================================================= */

function createPreviewBackButton() {

    const previewScreen = screens.preview;

    if (!previewScreen) return;

    if (getElement("backToGenerated")) {
        return;
    }

    const button = createElement(
        "button",
        "preview-back-button",
        "← BACK"
    );

    button.id = "backToGenerated";

    button.type = "button";

    button.addEventListener("click", function () {

        showScreen("ready");

    });

    const intro = previewScreen.querySelector(".form-intro");

    if (intro) {
        intro.before(button);
    } else {
        previewScreen.prepend(button);
    }
}


createPreviewBackButton();


/* =========================================================
   32. DOWNLOAD RESUME AS PDF
========================================================= */

const downloadPDFButton = getElement("downloadResumePDF");


if (downloadPDFButton) {

    downloadPDFButton.addEventListener("click", function () {

        collectAllFormData();

        saveState();

        const originalTitle = document.title;

        document.title =
            safeFilename(resumeData.fullName) + "-Resume";

        window.print();

        setTimeout(function () {

            document.title = originalTitle;

        }, 1000);

    });
}


/* =========================================================
   33. DOWNLOAD RESUME AS PNG
========================================================= */

const downloadPNGButton = getElement("downloadResumePNG");


if (downloadPNGButton) {

    downloadPNGButton.addEventListener(
        "click",
        async function () {

            const resume = document.querySelector(
                "#resumePreviewScreen .resume-preview"
            );

            if (!resume) {

                alert("Resume preview not found.");

                return;
            }


            if (typeof window.html2canvas !== "function") {

                alert(
                    "The PNG library could not load. Check your internet connection."
                );

                return;
            }


            const originalText = downloadPNGButton.textContent;

            downloadPNGButton.disabled = true;

            downloadPNGButton.textContent = "PREPARING PNG...";


            try {

                const canvas = await window.html2canvas(
                    resume,
                    {
                        scale: 2,
                        backgroundColor: "#ffffff",
                        useCORS: true,
                        allowTaint: false,
                        logging: false
                    }
                );


                const blob = await new Promise(
                    function (resolve, reject) {

                        canvas.toBlob(function (result) {

                            if (result) {
                                resolve(result);
                            } else {
                                reject(
                                    new Error("PNG creation failed.")
                                );
                            }

                        }, "image/png");

                    }
                );


                const url = URL.createObjectURL(blob);

                const link = document.createElement("a");

                link.href = url;

                link.download =
                    safeFilename(resumeData.fullName) + ".png";

                document.body.appendChild(link);

                link.click();

                link.remove();

                setTimeout(function () {

                    URL.revokeObjectURL(url);

                }, 1500);


            } catch (error) {

                console.error("PNG download error:", error);

                alert(
                    "Could not download the PNG. Please try again."
                );

            } finally {

                downloadPNGButton.disabled = false;

                downloadPNGButton.textContent = originalText;
            }

        }
    );
}


/* =========================================================
   34. RESTORE EDUCATION ENTRIES
========================================================= */

function restoreEducationEntries() {

    if (!educationList) return;

    const saved = resumeData.education || [];

    const firstEntry =
        educationList.querySelector(".education-entry");

    if (!firstEntry) return;


    // Keep one original entry and remove any old clones.

    educationList.querySelectorAll(
        ".education-entry:not(:first-child)"
    ).forEach(function (entry) {
        entry.remove();
    });


    if (!saved.length) {

        clearEducationEntry(firstEntry);

        setupEducationEntry(firstEntry);

        return;
    }


    fillEducationEntry(firstEntry, saved[0]);

    setupEducationEntry(firstEntry);


    for (let index = 1; index < saved.length; index++) {

        addEducationEntry(saved[index]);

    }
}


/* =========================================================
   35. RESTORE SKILL ENTRIES
========================================================= */

function restoreSkillEntries() {

    if (!skillsList) return;

    skillsList.replaceChildren();

    const saved = resumeData.skills || [];

    if (!saved.length) {

        addSkillEntry();

        return;
    }


    saved.forEach(function (skill) {

        addSkillEntry(skill);

    });
}


/* =========================================================
   36. RESTORE CERTIFICATION ENTRIES
========================================================= */

function restoreCertificationEntries() {

    setupCertificationContainer();

    if (!additionalCertificationContainer) return;

    additionalCertificationContainer.replaceChildren();


    const saved = resumeData.certifications || [];

    if (saved.length <= 1) {
        return;
    }


    saved.slice(1).forEach(function (certification) {

        const entry = createCertificationEntry({

            id: certification.id,

            "cert-name": certification.name,

            "cert-organization": certification.organization,

            "cert-year": certification.year,

            fileKey: certification.fileKey,

            fileName: certification.fileName

        });

        additionalCertificationContainer.appendChild(entry);

    });
}


/* =========================================================
   37. RESTORE UPLOADED FILE LABELS
========================================================= */

function restoreFileInput(input, key, name) {

    if (!input) return;

    if (key) {
        input.dataset.fileKey = key;
    }

    if (name) {
        input.dataset.fileName = name;
    }
}


function restoreUploadInformation() {

    // Profile picture.

    restoreFileInput(
        profilePictureInput,
        resumeData.profilePictureKey,
        resumeData.profilePictureName
    );


    // Skill project files.

    const skillGroups =
        document.querySelectorAll(".skill-group");

    skillGroups.forEach(function (group, index) {

        const skill = resumeData.skills[index];

        if (!skill) return;

        const input = group.querySelector(".skill-project-file");

        const label = group.querySelector(
            ".skill-project-file-name"
        );

        restoreFileInput(
            input,
            skill.projectFileKey,
            skill.projectFileName
        );

        if (label && skill.projectFileName) {
            label.textContent = skill.projectFileName;
        }
    });


    // First certificate.

    const firstCertificate = resumeData.certifications[0];

    if (firstCertificate) {

        restoreFileInput(
            getElement("certificateFile"),
            firstCertificate.fileKey,
            firstCertificate.fileName
        );

        const label = certificationFields?.querySelector(
            ".certificate-file-name"
        );

        if (label && firstCertificate.fileName) {
            label.textContent = firstCertificate.fileName;
        }
    }


    // Portfolio PDF.

    restoreFileInput(
        portfolioFileInput,
        resumeData.portfolio.fileKey,
        resumeData.portfolio.fileName
    );

    if (
        portfolioFileName &&
        resumeData.portfolio.fileName
    ) {

        portfolioFileName.textContent =
            resumeData.portfolio.fileName;
    }


    // Additional certificates.

    document.querySelectorAll(
        ".additional-certification-entries .certification-entry"
    ).forEach(function (entry, index) {

        const certification = resumeData.certifications[index + 1];

        if (!certification) return;

        const input = entry.querySelector(".cert-file");

        const label = entry.querySelector(
            ".certificate-file-name"
        );

        restoreFileInput(
            input,
            certification.fileKey,
            certification.fileName
        );

        if (label && certification.fileName) {
            label.textContent = certification.fileName;
        }
    });
}


/* =========================================================
   38. RESTORE ALL FORM FIELDS
========================================================= */

function restoreBasicFields() {

    personalFields.forEach(function (id) {

        setValue(id, resumeData[id]);

    });


    setValue("summary", resumeData.summary);

    updateSummaryCount();


    const experience = resumeData.experience;

    setValue("experienceRole", experience.role);

    setValue("organization", experience.organization);

    setValue("experienceDescription", experience.description);

    setValue("startYear", experience.startYear);

    setValue("endYear", experience.endYear);


    if (noExperienceCheckbox) {

        noExperienceCheckbox.checked =
            !experience.hasExperience;
    }

    updateExperienceState();


    setValue(
        "certificateName",
        resumeData.certifications[0]?.name || ""
    );

    setValue(
        "issuingOrganization",
        resumeData.certifications[0]?.organization || ""
    );

    setValue(
        "certificateYear",
        resumeData.certifications[0]?.year || ""
    );


    setValue(
        "portfolioUrl",
        resumeData.portfolio.portfolioUrl
    );

    setValue(
        "linkedinUrl",
        resumeData.portfolio.linkedinUrl
    );

    setValue(
        "githubUrl",
        resumeData.portfolio.githubUrl
    );

    setValue(
        "otherLinks",
        resumeData.portfolio.otherLinks
    );
}


/* =========================================================
   39. RESTORE APPLICATION
========================================================= */

function restoreApplication() {

    restoreBasicFields();

    restoreEducationEntries();

    restoreSkillEntries();

    restoreCertificationEntries();


    if (resumeData.certificationChoice) {

        setCertificationChoice(
            resumeData.certificationChoice
        );

    } else {

        hideElement(certificationFields);

        hideElement(generateResumeButton);

        hideElement(noCertificationMessage);
    }


    restoreUploadInformation();

    updateTemplateSelection(selectedTemplate);
}


/* =========================================================
   40. GLOBAL AUTOSAVE LISTENERS
========================================================= */

document.addEventListener("input", function (event) {

    if (
        event.target.matches(
            "input:not([type='file']), textarea"
        )
    ) {

        saveState();
    }
});


document.addEventListener("change", function (event) {

    if (
        event.target.matches(
            "select, input[type='checkbox']"
        )
    ) {

        saveState();
    }
});


/* =========================================================
   41. COMPLETION METER
========================================================= */

function createCompletionMeter() {

    const personalScreen = screens.personal;

    if (!personalScreen) return;

    if (getElement("completionMeter")) return;


    const meter = createElement(
        "div",
        "completion-meter"
    );

    meter.id = "completionMeter";


    const top = createElement(
        "div",
        "completion-meter-top"
    );

    const label = createElement(
        "span",
        "",
        "Resume completion"
    );

    const percentage = createElement(
        "strong",
        "",
        "0%"
    );

    percentage.id = "completionPercentage";

    top.append(label, percentage);


    const track = createElement(
        "div",
        "completion-meter-track"
    );

    const fill = createElement(
        "div",
        "completion-meter-fill"
    );

    fill.id = "completionMeterFill";

    track.appendChild(fill);

    meter.append(top, track);


    const header = personalScreen.querySelector(".form-header");

    if (header) {
        header.after(meter);
    }
}


function updateCompletionMeter() {

    const fields = [
        resumeData.fullName,
        resumeData.role,
        resumeData.email,
        resumeData.phone,
        resumeData.summary,
        resumeData.education.length > 0,
        resumeData.skills.length > 0
    ];

    const completed = fields.filter(Boolean).length;

    const percentage = Math.round(
        completed / fields.length * 100
    );

    const percentageElement =
        getElement("completionPercentage");

    const fill = getElement("completionMeterFill");

    if (percentageElement) {
        percentageElement.textContent = percentage + "%";
    }

    if (fill) {
        fill.style.width = percentage + "%";
    }
}


createCompletionMeter();


/* =========================================================
   42. INITIALIZE APPLICATION
========================================================= */


async function initializeResumeStudio() {

    // CLEAR PREVIOUS RESUME DATA ON EVERY PAGE LOAD
    localStorage.removeItem(STORAGE_KEY);

    // Start with completely fresh resume data
    resumeData = structuredClone(defaultResumeData);

    selectedTemplate = "ivory-elegance";

    // Initialize the application with empty fields
    restoreApplication();

    updateTemplateSelection(selectedTemplate);

    updateSummaryCount();

    createTemplateSwitcher();

    createPreviewBackButton();

    updateCompletionMeter();

    showScreen("welcome");

    console.log("Resume Studio initialized with fresh data.");
}

initializeResumeStudio();

