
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

const STORAGE_KEY = "resumeStudioData_v3";
const LEGACY_STORAGE_KEY = "resumeStudioData_v2";
const ACTIVE_DRAFT_KEY = "careerStudioActiveDraft_v1";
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
    dashboard: getElement("dashboardScreen"),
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

    document.body.classList.toggle("dashboard-active", screenName === "dashboard");

    const selectedScreen = screens[screenName];

    if (!selectedScreen) {
        console.error("Screen not found:", screenName);
        return;
    }

    // The dashboard is a two-column CSS Grid. Do not override its
    // grid display with the generic block display used by form screens.
    const displayMode = screenName === "dashboard"
        ? "grid"
        : screenName === "welcome"
            ? "flex"
            : "block";

    showElement(selectedScreen, displayMode);

    const dashboardReturn = getElement("dashboardReturnButton");
    if (dashboardReturn) {
        dashboardReturn.hidden = screenName === "dashboard";
    }

    if (screenName === "dashboard") {
        updateCareerStudioDashboard();
    }

    document.querySelectorAll(".cs-nav button").forEach(button => {
        button.classList.toggle("active", button.dataset.goScreen === screenName ||
            (screenName === "templates" && button.textContent.includes("My Resumes")));
    });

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
    dateOfBirth: "",
    countryCode: "+91",
    summary: "",

    profilePictureKey: "",
    profilePictureName: "",

    education: [],

    skills: [],

    experienceChoice: "",
    experiences: [],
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
    // A draft is persisted only after the user has actually entered data.
    // Dashboard navigation and template browsing must never create a phantom draft.
    if (localStorage.getItem(ACTIVE_DRAFT_KEY) !== "1") {
        if (typeof updateCareerStudioDashboard === "function") updateCareerStudioDashboard();
        return;
    }

    try {
        collectAllFormData();
        resumeData.selectedTemplate = selectedTemplate;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(resumeData));
        if (typeof updateCareerStudioDashboard === "function") {
            updateCareerStudioDashboard();
        }
    } catch (error) {
        console.error("Autosave failed:", error);
    }
}

function markDraftAsStarted() {
    localStorage.setItem(ACTIVE_DRAFT_KEY, "1");
}

function hasMeaningfulDraft(data) {
    if (!data) return false;
    const textFields = ["fullName", "role", "email", "phone", "location", "dateOfBirth", "summary"];
    if (textFields.some(key => String(data[key] || "").trim().length > 0)) return true;
    if (Array.isArray(data.education) && data.education.some(item => Object.values(item || {}).some(v => String(v || "").trim()))) return true;
    if (Array.isArray(data.skills) && data.skills.some(item => Object.values(typeof item === "object" ? item : {value:item}).some(v => String(v || "").trim()))) return true;
    if (Array.isArray(data.experiences) && data.experiences.some(item => Object.values(item || {}).some(v => String(v || "").trim()))) return true;
    if (Array.isArray(data.certifications) && data.certifications.some(item => Object.values(item || {}).some(v => String(v || "").trim()))) return true;
    return false;
}

function clearCurrentDraft() {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ACTIVE_DRAFT_KEY);
    resumeData = structuredClone(defaultResumeData);
    selectedTemplate = "ivory-elegance";
}

function loadSavedState() {
    try {
        // Ignore and remove the old v2 autosave. It was created by earlier builds
        // without a reliable "user started a draft" marker and caused phantom drafts.
        localStorage.removeItem(LEGACY_STORAGE_KEY);

        if (localStorage.getItem(ACTIVE_DRAFT_KEY) !== "1") {
            localStorage.removeItem(STORAGE_KEY);
            resumeData = structuredClone(defaultResumeData);
            selectedTemplate = "ivory-elegance";
            return;
        }

        const savedData = localStorage.getItem(STORAGE_KEY);
        if (!savedData) {
            localStorage.removeItem(ACTIVE_DRAFT_KEY);
            resumeData = structuredClone(defaultResumeData);
            selectedTemplate = "ivory-elegance";
            return;
        }

        const parsedData = JSON.parse(savedData);
        if (!hasMeaningfulDraft(parsedData)) {
            clearCurrentDraft();
            return;
        }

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
        selectedTemplate = TEMPLATE_NAMES.includes(resumeData.selectedTemplate)
            ? resumeData.selectedTemplate
            : "ivory-elegance";
    } catch (error) {
        console.error("Could not restore saved information:", error);
        clearCurrentDraft();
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



// Explicit delegated handling keeps every template card, including #10, selectable.
document.addEventListener("click", function(event) {
    const card = event.target.closest(".template-card[data-template]");
    if (!card) return;
    event.preventDefault();
    updateTemplateSelection(card.dataset.template);
}, true);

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
   REQUIRED FIELD VALIDATION
========================================================= */
function clearValidationErrors(scope = document) {
    scope.querySelectorAll(".field-error").forEach(node => node.remove());
    scope.querySelectorAll(".field-invalid").forEach(node => node.classList.remove("field-invalid"));
    scope.querySelectorAll("[aria-invalid='true']").forEach(node => node.removeAttribute("aria-invalid"));
    scope.querySelectorAll(".screen-validation-error").forEach(node => node.remove());
}

function markInvalid(input, message) {
    if (!input) return false;
    input.classList.add("field-invalid");
    input.setAttribute("aria-invalid", "true");
    const group = input.closest(".form-group") || input.parentElement;
    if (group && !group.querySelector(":scope > .field-error")) {
        const error = createElement("span", "field-error", "! " + (message || "This field is required."));
        group.appendChild(error);
    }
    return false;
}

function validateRequiredInput(input, message) {
    if (!input || !String(input.value || "").trim()) return markInvalid(input, message);
    if (input.type === "email" && !input.checkValidity()) return markInvalid(input, "Enter a valid email address.");
    if (input.type === "url" && !input.checkValidity()) return markInvalid(input, "Enter a valid URL.");
    return true;
}

function showScreenValidation(scope, message) {
    let note = scope.querySelector(".screen-validation-error");
    if (!note) {
        note = createElement("p", "screen-validation-error", message);
        const form = scope.querySelector("form") || scope;
        form.prepend(note);
    } else {
        note.textContent = message;
    }
}

function validatePersonalScreen() {
    const scope = screens.personal;
    clearValidationErrors(scope);
    const ids = ["fullName", "role", "email", "phone", "location", "dateOfBirth"];
    let valid = true;
    ids.forEach(id => { if (!validateRequiredInput(getElement(id))) valid = false; });
    const phone = getElement("phone");
    const selectedCountry = getElement("countryCode");
    const expectedLength = Number(selectedCountry?.selectedOptions?.[0]?.dataset.length || 0);
    if (phone && expectedLength && phone.value.replace(/\\D/g, "").length !== expectedLength) {
        markInvalid(phone, `Enter exactly ${expectedLength} digits for the selected country.`);
        valid = false;
    }
    if (!valid) showScreenValidation(scope, "Please complete all required personal information before continuing.");
    return valid;
}

function validateSummaryScreen() {
    const scope = screens.summary;
    clearValidationErrors(scope);
    let valid = true;
    if (!validateRequiredInput(getElement("summary"), "Your summary is required.")) valid = false;
    const picture = getElement("profilePicture");
    if (!(picture?.dataset.fileKey || picture?.files?.length)) {
        markInvalid(picture, "Please upload your profile picture.");
        valid = false;
    }
    if (!valid) showScreenValidation(scope, "Please add your summary and profile picture before continuing.");
    return valid;
}

function validateEducationScreen() {
    const scope = screens.education;
    clearValidationErrors(scope);
    let valid = true;
    const entries = [...scope.querySelectorAll(".education-entry")];
    if (!entries.length) valid = false;
    entries.forEach(entry => {
        const type = entry.querySelector(".education-type");
        const degree = entry.querySelector(".degree-program");
        const customDegree = entry.querySelector(".degree-custom");
        const diploma = entry.querySelector(".diploma-name");
        const other = entry.querySelector(".other-education");
        const required = [
            [type, "Select your qualification."],
            [entry.querySelector(".school-university"), "School or university is required."],
            [entry.querySelector(".percentage-gpa"), "Percentage or GPA is required."],
            [entry.querySelector(".completion-year"), "Year of completion is required."]
        ];
        required.forEach(([input, msg]) => { if (!validateRequiredInput(input, msg)) valid = false; });
        const t = type?.value || "";
        if ((t === "UG / Bachelor's Degree" || t === "PG / Master's Degree") && !validateRequiredInput(degree, "Select your degree / program.")) valid = false;
        if (degree?.value?.toLowerCase().includes("other") && !validateRequiredInput(customDegree, "Enter your degree / program.")) valid = false;
        if (t === "Diploma" && !validateRequiredInput(diploma, "Enter your diploma name.")) valid = false;
        if (t === "PhD") {
            if (!validateRequiredInput(entry.querySelector(".phd-name"), "Enter your PhD name.")) valid = false;
            if (!validateRequiredInput(entry.querySelector(".phd-institute"), "Enter your institute or university.")) valid = false;
            if (!entry.querySelector(".phd-studying")?.checked && !validateRequiredInput(entry.querySelector(".phd-year"), "Enter the year of completion.")) valid = false;
        }
        if (t === "Other" && !validateRequiredInput(other, "Enter your qualification.")) valid = false;
    });
    if (!valid) showScreenValidation(scope, "Complete every required field in each education entry before continuing.");
    return valid;
}

function validateSkillsScreen() {
    const scope = screens.skills;
    clearValidationErrors(scope);
    let valid = true;
    const groups = [...scope.querySelectorAll(".skill-group")];
    if (!groups.length) valid = false;
    groups.forEach(group => {
        const input = group.querySelector(".skill-input");
        if (!validateRequiredInput(input, "Skill name is required.")) valid = false;
    });
    if (!valid) showScreenValidation(scope, "Enter skill. Project uploads are optional.");
    return valid;
}

function validateExperienceScreen() {
    const scope = screens.experience;
    clearValidationErrors(scope);
    if (!resumeData.experienceChoice) {
        showScreenValidation(scope, "Please select YES or NO to continue.");
        return false;
    }
    if (resumeData.experienceChoice === "no") return true;
    let valid = true;
    const entries = [...getElement("experienceEntries").querySelectorAll(".experience-entry")];
    if (!entries.length) valid = false;
    entries.forEach(entry => {
        [".experience-role", ".experience-organization", ".experience-description", ".experience-start", ".experience-end"].forEach(selector => {
            if (!validateRequiredInput(entry.querySelector(selector))) valid = false;
        });
    });
    if (!valid) showScreenValidation(scope, "Complete all fields for every experience entry, or select NO if you have none.");
    return valid;
}

function validateCertificationScreen() {
    const scope = screens.certifications;
    clearValidationErrors(scope);
    if (!resumeData.certificationChoice) {
        showScreenValidation(scope, "Please select YES or NO to continue.");
        return false;
    }
    if (resumeData.certificationChoice === "no") return true;
    let valid = true;
    const entries = [scope.querySelector("#certificationFields > .form-group") ? scope.querySelector("#certificationFields") : null].filter(Boolean);
    if (!validateRequiredInput(getElement("certificateName"))) valid = false;
    if (!validateRequiredInput(getElement("issuingOrganization"))) valid = false;
    if (!validateRequiredInput(getElement("certificateYear"))) valid = false;
    scope.querySelectorAll(".additional-certification-entries .certification-entry").forEach(entry => {
        [".cert-name", ".cert-organization", ".cert-year"].forEach(selector => {
            if (!validateRequiredInput(entry.querySelector(selector))) valid = false;
        });
    });
    if (!valid) showScreenValidation(scope, "Certificate name, issuing organization and year are required for every certificate.");
    return valid;
}

function validatePortfolioScreen() {
    const scope = screens.portfolio;
    clearValidationErrors(scope);
    const linkedin = getElement("linkedinUrl");
    const valid = validateRequiredInput(linkedin, "Your LinkedIn profile is required.");
    if (!valid) showScreenValidation(scope, "Add your LinkedIn profile before generating your resume. Portfolio and GitHub links are optional.");
    return valid;
}

function applyRequiredStars() {
    const labelTargets = [
        ["#fullName", "Full Name"], ["#role", "Role / Title"],
        ["#email", "Email"], ["#phone", "Phone"], ["#location", "Location"], ["#dateOfBirth", "Date of Birth"],
        ["#summary", "Your Summary"], ["#profilePicture", "Add your picture"],
        [".education-type", "Education / Qualification"],
        [".school-university", "School / University"],
        [".percentage-gpa", "Percentage / GPA"], [".completion-year", "Year of Completion"],
        ["#certificateName", "Certificate Name"], ["#issuingOrganization", "Issuing Organization"],
        ["#certificateYear", "Year"], ["#linkedinUrl", "LinkedIn profile"], [".skill-input", "Skill"]
    ];
    labelTargets.forEach(([selector, text]) => {
        document.querySelectorAll(selector).forEach(input => {
            const label = input.id ? document.querySelector(`label[for="${input.id}"]`) : input.closest(".form-group")?.querySelector("label");
            if (label && !label.querySelector(".required-star")) {
                const star = createElement("span", "required-star", "*");
                label.appendChild(document.createTextNode(" "));
                label.appendChild(star);
            }
        });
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
    "location",
    "dateOfBirth"
];


function collectPersonalData() {

    personalFields.forEach(function (id) {
        resumeData[id] = getValue(id);
    });
    resumeData.countryCode = getValue("countryCode") || "+91";
}


const nextToSummaryButton = getElement("nextToSummary");

const backToWelcomeButton = getElement("backToWelcome");


if (nextToSummaryButton) {

    nextToSummaryButton.addEventListener("click", function () {

        if (!validatePersonalScreen()) return;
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

        if (!validateSummaryScreen()) return;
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

    let phdGroup = entry.querySelector(".phd-details-group");
    if (!phdGroup) {
        phdGroup = createElement("div", "phd-details-group");
        phdGroup.style.display = "none";
        phdGroup.innerHTML = `
          <div class="form-group"><label>PhD Name</label><input class="phd-name" type="text" placeholder="Enter your research / PhD title"></div>
          <div class="form-group"><label>Institute / University</label><input class="phd-institute" type="text" placeholder="Institute or university"></div>
          <label class="education-option"><input class="phd-studying" type="checkbox"> Still studying</label>
          <div class="form-group phd-year-group"><label>Year of Completion</label><input class="phd-year" type="number" min="1950" max="2100" placeholder="YYYY"></div>`;
        const anchor = entry.querySelector(".completion-group") || entry.lastElementChild;
        anchor.after(phdGroup);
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
    const isPhD = type === "PhD";
    const phdGroup = entry.querySelector(".phd-details-group");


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
        showElement(specializationGroup,
            isPolytechnic ? "block" : "none");
        const label = specializationGroup.querySelector("label");
        if (label) label.textContent = isPolytechnic ? "Field / Specialization" : "Specialization";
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
        showElement(streamGroup, type === "12th" ? "block" : "none");
    }

    const stillStudyingGroup = stillStudying?.closest(".education-option");
    if (stillStudyingGroup) {
        showElement(stillStudyingGroup, type !== "10th" ? "flex" : "none");
        if (type === "10th") stillStudying.checked = false;
    }

    if (completionGroup) {
        showElement(completionGroup, isPhD ? "none" : "block");
    }
    if (phdGroup) {
        showElement(phdGroup, isPhD ? "block" : "none");
        const studying = phdGroup.querySelector(".phd-studying")?.checked;
        showElement(phdGroup.querySelector(".phd-year-group"), studying ? "none" : "block");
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
    entry.querySelector(".phd-studying")?.addEventListener("change", function () {
        updateEducationFields(entry);
        saveState();
    });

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
        ".completion-year": data.completionYear,
        ".phd-name": data.phdName,
        ".phd-institute": data.phdInstitute,
        ".phd-year": data.phdYear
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

    if (entry.querySelector(".phd-studying")) entry.querySelector(".phd-studying").checked = Boolean(data.phdStudying);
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
                    Boolean(entry.querySelector(".still-studying")?.checked || entry.querySelector(".phd-studying")?.checked),

                completionYear:
                    entry.querySelector(".completion-year")?.value.trim() || "",
                phdName: entry.querySelector(".phd-name")?.value.trim() || "",
                phdInstitute: entry.querySelector(".phd-institute")?.value.trim() || "",
                phdStudying: Boolean(entry.querySelector(".phd-studying")?.checked),
                phdYear: entry.querySelector(".phd-year")?.value.trim() || ""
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

        if (!validateEducationScreen()) return;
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
        "×"
    );

    removeButton.type = "button";
    removeButton.setAttribute("aria-label", "Remove skill");
    removeButton.title = "Remove skill";
    removeButton.addEventListener("click", function () {
        if (skillsList.querySelectorAll(".skill-group").length > 1) {
            group.remove();
        } else {
            input.value = "";
            fileInput.value = "";
            delete fileInput.dataset.fileKey;
            fileName.textContent = "No file selected";
        }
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
            "×"
        );

        removeButton.type = "button";
        removeButton.setAttribute("aria-label", "Remove skill");
        removeButton.title = "Remove skill";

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

        if (!validateSkillsScreen()) return;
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
   13. EXPERIENCE — YES / NO + MULTIPLE ENTRIES
========================================================= */
const experienceFields = getElement("experienceFields");
const experienceEntries = getElement("experienceEntries");
const experienceYesButton = getElement("experienceYes");
const experienceNoButton = getElement("experienceNo");
const noExperienceMessage = getElement("noExperienceMessage");
const addExperienceButton = getElement("addExperience");

resumeData.experienceChoice = resumeData.experienceChoice ||
    (resumeData.experience?.hasExperience === false ? "no" : "");
resumeData.experiences = Array.isArray(resumeData.experiences) ? resumeData.experiences : [];

function createExperienceEntry(data = {}) {
    const entry = createElement("div", "experience-entry");
    entry.dataset.entryId = data.id || makeId();
    const header = createElement("div", "experience-entry-header");
    header.appendChild(createElement("strong", "", "Experience details"));
    const remove = createElement("button", "remove-experience", "×");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove experience");
    remove.addEventListener("click", () => {
        if (experienceEntries.querySelectorAll(".experience-entry").length > 1) entry.remove();
        else entry.querySelectorAll("input,textarea").forEach(input => input.value = "");
        collectExperienceData(); saveState();
    });
    header.appendChild(remove);
    const fields = [
        ["Role / Position", "experience-role", "Example: Web Development Intern", data.role],
        ["Organization", "experience-organization", "Example: ABC Company", data.organization],
        ["Description", "experience-description", "Describe your responsibilities and achievements...", data.description],
        ["Start Year", "experience-start", "2025", data.startYear],
        ["End Year", "experience-end", "2026", data.endYear]
    ];
    entry.appendChild(header);
    fields.forEach(([labelText, className, placeholder, value]) => {
        const group = createElement("div", "form-group");
        const label = createElement("label", "", labelText + " ");
        label.appendChild(createElement("span", "required-star", "*"));
        let input;
        if (className === "experience-description") {
            input = createElement("textarea", className);
        } else {
            input = createElement("input", className);
            input.type = "text";
        }
        input.placeholder = placeholder;
        input.value = value || "";
        group.append(label, input);
        entry.appendChild(group);
    });
    entry.querySelectorAll("input,textarea").forEach(input => input.addEventListener("input", saveState));
    return entry;
}

function setExperienceChoice(choice) {
    resumeData.experienceChoice = choice;
    experienceYesButton?.classList.toggle("selected", choice === "yes");
    experienceNoButton?.classList.toggle("selected", choice === "no");
    if (choice === "yes") {
        showElement(experienceFields, "block");
        hideElement(noExperienceMessage);
        if (!experienceEntries.querySelector(".experience-entry")) {
            const existing = resumeData.experiences.length ? resumeData.experiences :
                (resumeData.experience?.role || resumeData.experience?.organization ? [resumeData.experience] : [{}]);
            existing.forEach(item => experienceEntries.appendChild(createExperienceEntry(item)));
        }
    } else {
        hideElement(experienceFields);
        showElement(noExperienceMessage, "block");
        resumeData.experiences = [];
    }
    saveState();
}

function collectExperienceData() {
    const hasExperience = resumeData.experienceChoice === "yes";
    const entries = hasExperience ? [...experienceEntries.querySelectorAll(".experience-entry")].map(entry => ({
        id: entry.dataset.entryId || makeId(),
        role: entry.querySelector(".experience-role")?.value.trim() || "",
        organization: entry.querySelector(".experience-organization")?.value.trim() || "",
        description: entry.querySelector(".experience-description")?.value.trim() || "",
        startYear: entry.querySelector(".experience-start")?.value.trim() || "",
        endYear: entry.querySelector(".experience-end")?.value.trim() || ""
    })) : [];
    resumeData.experiences = entries;
    resumeData.experience = hasExperience ? {hasExperience:true, ...(entries[0] || {})} :
        {hasExperience:false, role:"", organization:"", description:"", startYear:"", endYear:""};
}

experienceYesButton?.addEventListener("click", () => setExperienceChoice("yes"));
experienceNoButton?.addEventListener("click", () => setExperienceChoice("no"));
addExperienceButton?.addEventListener("click", () => {
    experienceEntries.appendChild(createExperienceEntry());
    saveState();
});

const nextToCertificationsButton = getElement("nextToCertifications");
const backToSkillsButton = getElement("backToSkills");
if (nextToCertificationsButton) {
    nextToCertificationsButton.addEventListener("click", function () {
        if (!validateExperienceScreen()) return;
        collectExperienceData();
        showScreen("certifications");
    });
}
if (backToSkillsButton) backToSkillsButton.addEventListener("click", () => showScreen("skills"));


/* =========================================================
   14. CERTIFICATIONS
========================================================= */

const certificationFields = getElement("certificationFields");

const certificationYesButton = getElement("certificationYes");

const certificationNoButton = getElement("certificationNo");

const noCertificationMessage =
    getElement("noCertificationMessage");

const continueFromCertificationButton = getElement("continueFromCertification");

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

        showElement(continueFromCertificationButton, "inline-block");

    } else if (choice === "no") {

        hideElement(certificationFields);

        showElement(noCertificationMessage, "block");

        showElement(continueFromCertificationButton, "inline-block");

        resumeData.certifications = [];
        if (additionalCertificationContainer) additionalCertificationContainer.replaceChildren();
        ["certificateName", "issuingOrganization", "certificateYear"].forEach(id => setValue(id, ""));
        const firstFile = getElement("certificateFile");
        if (firstFile) { firstFile.value = ""; delete firstFile.dataset.fileKey; delete firstFile.dataset.fileName; }
        const firstFileLabel = certificationFields?.querySelector(".certificate-file-name");
        if (firstFileLabel) firstFileLabel.textContent = "No file selected";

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
            labelText.replace(" *", "") + " "
        );
        if (labelText.includes("*")) label.appendChild(createElement("span", "required-star", "*"));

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
        "Certificate Name *",
        "cert-name",
        "Example: Responsive Web Design"
    );

    const organizationGroup = createField(
        "Issuing Organization *",
        "cert-organization",
        "Example: freeCodeCamp"
    );

    const yearGroup = createField(
        "Year *",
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

if (continueFromCertificationButton) {

    continueFromCertificationButton.addEventListener("click", function () {

        if (!validateCertificationScreen()) return;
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

            if (!validatePortfolioScreen()) return;
            collectAllFormData();

            saveState();
            saveCompletedResume();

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
        [resumeData.countryCode, resumeData.phone].filter(Boolean).join(" "),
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

        } else if (education.educationType === "PhD" && education.phdName) {
            qualification += " — " + education.phdName;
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


        if (education.phdInstitute) {
            item.appendChild(createElement("p", "resume-item-detail", education.phdInstitute));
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




        if (education.percentageGpa) {

            item.appendChild(
                createElement(
                    "p",
                    "resume-item-description",
                    education.percentageGpa
                )
            );
        }


        const completion = education.educationType === "PhD" ? education.phdYear : education.completionYear;
        const yearText = education.stillStudying
            ? "Currently studying" + (completion ? " · Expected completion: " + completion : "")
            : completion;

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

    const experiences = Array.isArray(resumeData.experiences) ? [...resumeData.experiences] : [];
    if (resumeData.experienceChoice === "no" || resumeData.experience?.hasExperience === false) {
        container.textContent = "No professional experience yet.";
        return;
    }
    if (!experiences.length) {
        const legacy = resumeData.experience || {};
        if (legacy.role || legacy.organization || legacy.description || legacy.startYear || legacy.endYear) experiences.push(legacy);
    }
    if (!experiences.length) {
        container.textContent = "No experience details added.";
        return;
    }
    experiences.forEach(experience => {
        const item = createElement("div", "resume-item");
        if (experience.role) item.appendChild(createElement("h4", "resume-item-title", experience.role));
        if (experience.organization) item.appendChild(createElement("p", "resume-item-description", experience.organization));
        const dates = [experience.startYear, experience.endYear].filter(Boolean).join(" – ");
        if (dates) item.appendChild(createElement("p", "resume-item-description", dates));
        if (experience.description) item.appendChild(createElement("p", "resume-item-description", experience.description));
        container.appendChild(item);
    });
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


    const experienceChoice = resumeData.experienceChoice ||
        (resumeData.experience?.hasExperience === false ? "no" : "");
    if (experienceChoice) {
        setExperienceChoice(experienceChoice);
        if (experienceChoice === "yes" && Array.isArray(resumeData.experiences) && resumeData.experiences.length) {
            experienceEntries.replaceChildren();
            resumeData.experiences.forEach(item => experienceEntries.appendChild(createExperienceEntry(item)));
        }
    }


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
        hideElement(continueFromCertificationButton);
        hideElement(noCertificationMessage);
    }


    restoreUploadInformation();

    updateTemplateSelection(selectedTemplate);
}


/* =========================================================
   40. GLOBAL AUTOSAVE LISTENERS
========================================================= */

document.addEventListener("input", function (event) {
    if (event.target.matches("input:not([type='file']), textarea") && event.target.closest("#personalScreen, #summaryScreen, #educationScreen, #skillsScreen, #experienceScreen, #certificationScreen, #portfolioScreen")) {
        if (String(event.target.value || "").trim()) markDraftAsStarted();
        const group = event.target.closest(".form-group") || event.target.parentElement;
        if (event.target.value.trim()) {
            event.target.classList.remove("field-invalid");
            event.target.removeAttribute("aria-invalid");
            group?.querySelectorAll(":scope > .field-error").forEach(node => node.remove());
        }
        saveState();
    }
});


document.addEventListener("change", function (event) {

    if (
        event.target.matches("select, input[type='checkbox']") &&
        event.target.closest("#personalScreen, #summaryScreen, #educationScreen, #skillsScreen, #experienceScreen, #certificationScreen, #portfolioScreen")
    ) {
        if (event.target.value || event.target.checked) markDraftAsStarted();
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
   CAREER STUDIO DASHBOARD
========================================================= */

function updateCareerStudioDashboard() {
    if (!getElement("dashboardScreen")) return;

    const hasPersonal = Boolean(
        resumeData.fullName || resumeData.role || resumeData.email || resumeData.phone
    );
    const personal = [
        resumeData.fullName, resumeData.role, resumeData.email, resumeData.phone
    ].filter(Boolean).length / 4 * 100;
    const education = resumeData.education.length ? 100 : 0;
    const skills = resumeData.skills.length ? 100 : 0;
    const experience = (
        resumeData.experienceChoice === "no" ||
        resumeData.experiences?.length ||
        resumeData.experience?.role ||
        resumeData.experience?.organization
    ) ? 100 : 0;
    const overall = Math.round((personal + education + skills + experience) / 4);
    const score = Math.round((personal * 0.25) + (education * 0.25) + (skills * 0.25) + (experience * 0.25));

    const setText = (id, value) => {
        const node = getElement(id);
        if (node) node.textContent = value;
    };
    setText("careerScore", score);
    setText("analyzerScore", score + "%");
    setText("resumeCount", hasPersonal ? "1" : "0");
    setText("draftStatus", hasPersonal ? "Saved draft →" : "Start building →");
    setText("progressPersonal", Math.round(personal) + "%");
    setText("progressEducation", Math.round(education) + "%");
    setText("progressSkills", Math.round(skills) + "%");
    setText("progressExperience", Math.round(experience) + "%");
    setText("overallText", "Overall Completeness: " + overall + "%");

    const fill = getElement("overallFill");
    if (fill) fill.style.width = overall + "%";

    const analyzerLabel = document.querySelector(".cs-analyzer-ring b");
    if (analyzerLabel) analyzerLabel.textContent = hasPersonal ? "Profile progress" : "Not analyzed";

    const scoreLabel = document.querySelector(".cs-score-card > b");
    if (scoreLabel) scoreLabel.textContent = score >= 80 ? "🏆 Excellent!" : score >= 40 ? "✨ Good progress!" : "🏆 Getting started!";
}

function showDashboardNotice(message) {
    const notice = getElement("csDashboardNotice");
    if (!notice) return;
    notice.textContent = message;
    notice.classList.add("visible");
    window.setTimeout(() => notice.classList.remove("visible"), 3500);
}

document.querySelectorAll("[data-template-pick]").forEach(button => {
    button.addEventListener("click", () => {
        updateTemplateSelection(button.dataset.templatePick);
        showScreen("templates");
    });
});


// Theme buttons are handled centrally by applyTheme() below so the sidebar,
// dashboard cards, modal windows and theme label always stay synchronized.
document.querySelectorAll("[data-theme]").forEach(button => {
    button.addEventListener("click", event => {
        event.preventDefault();
        applyTheme(button.dataset.theme);
    });
});

const careerSearch = getElement("careerSearch");
careerSearch?.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    const query = careerSearch.value.trim().toLowerCase();
    if (!query) return;
    if (query.includes("resume") || query.includes("template")) showScreen("templates");
    else if (query.includes("portfolio")) showScreen("portfolio");
    else if (query.includes("project")) showScreen("skills");
    else if (query.includes("analy")) getElement("csAnalyzerPanel")?.scrollIntoView({ behavior: "smooth" });
    else showDashboardNotice("No matching Career Studio section found for: " + careerSearch.value);
});


/* =========================================================
   CAREER STUDIO NAVIGATION SUPPORT
========================================================= */

function createDashboardReturnButton() {
    if (getElement("dashboardReturnButton")) return;

    const button = createElement("button", "cs-dashboard-return", "← Back to Career Studio");
    button.id = "dashboardReturnButton";
    button.type = "button";
    button.hidden = true;
    button.addEventListener("click", () => showScreen("dashboard"));
    document.body.appendChild(button);
}

createDashboardReturnButton();

getElement("careerNotifications")?.addEventListener("click", () => {
    showDashboardNotice("You're all caught up. New career updates will appear here.");
});

document.querySelector(".cs-bell")?.addEventListener("click", () => {
    showDashboardNotice("You're all caught up. New career updates will appear here.");
});

document.querySelector(".cs-profile")?.addEventListener("click", () => {
    showDashboardNotice("Profile settings will be available here. Use the theme selector to customize your workspace for now.");
});

/* =========================================================
   42. INITIALIZE APPLICATION
========================================================= */


async function initializeResumeStudio() {

    applyRequiredStars();

    // Restore the user's saved draft instead of deleting it on every load.
    // Uploaded files remain in IndexedDB and are restored by restoreUploadInformation().
    resumeData = structuredClone(defaultResumeData);
    loadSavedState();

    // Restore saved form values and uploaded-file labels.
    restoreApplication();
    if (getElement("countryCode") && resumeData.countryCode) getElement("countryCode").value = resumeData.countryCode;
    if (getElement("dateOfBirth") && resumeData.dateOfBirth) getElement("dateOfBirth").value = resumeData.dateOfBirth;

    updateTemplateSelection(selectedTemplate);

    updateSummaryCount();

    createTemplateSwitcher();

    createPreviewBackButton();

    updateCompletionMeter();
    updateCareerStudioDashboard();

    showScreen("dashboard");

    console.log("Career Studio initialized.");
}

initializeResumeStudio();



/* =========================================================
   CAREER STUDIO REQUESTED DASHBOARD MODULES
========================================================= */
const CS_RESUMES_KEY = "careerStudioSavedResumes_v1";
const CS_PROFILE_KEY = "careerStudioProfile_v1";
const CS_THEME_KEY = "careerStudioTheme_v1";
const csModalLayer = getElement("csModalLayer");
const csModalTitle = getElement("csModalTitle");
const csModalContent = getElement("csModalContent");

function csOpenModal(title, html) {
    if (!csModalLayer) return;
    csModalTitle.textContent = title;
    csModalContent.innerHTML = html;
    csModalLayer.hidden = false;
    document.body.classList.add("cs-modal-open");
}
function csCloseModal() {
    if (csModalLayer) csModalLayer.hidden = true;
    document.body.classList.remove("cs-modal-open");
}
getElement("csModalClose")?.addEventListener("click", csCloseModal);
csModalLayer?.addEventListener("click", e => { if (e.target === csModalLayer) csCloseModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") csCloseModal(); });

function getSavedResumes() {
    try { return JSON.parse(localStorage.getItem(CS_RESUMES_KEY) || "[]"); }
    catch { return []; }
}
function saveCompletedResume() {
    const all = getSavedResumes();
    const record = {
        id: makeId(),
        name: resumeData.fullName || "Untitled Resume",
        role: resumeData.role || "Professional Resume",
        template: selectedTemplate,
        createdAt: new Date().toISOString(),
        data: structuredClone(resumeData)
    };
    all.unshift(record);
    localStorage.setItem(CS_RESUMES_KEY, JSON.stringify(all.slice(0, 50)));
    updateCareerStudioDashboard();
}
function openMyResumes() {
    const resumes = getSavedResumes();
    const rows = resumes.length ? resumes.map(r => `
      <article class="cs-list-row">
        <div><strong>${escapeHTML(r.name)}</strong><small>${escapeHTML(r.role)} · ${escapeHTML(TEMPLATE_LABELS[r.template] || r.template)} · ${new Date(r.createdAt).toLocaleDateString()}</small></div>
        <button type="button" data-open-saved="${r.id}">Open</button>
      </article>`).join("") : `<div class="cs-empty-state"><span>▤</span><h3>No resumes created</h3><p>Your completed resumes will appear here.</p><button type="button" data-create-resume>＋ Create Now</button></div>`;
    csOpenModal("My Resumes", `<p class="cs-modal-subtitle">${resumes.length} resume${resumes.length===1?"":"s"} created</p>${rows}`);
}
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function openDraftManager() {
    const hasDraft = localStorage.getItem(ACTIVE_DRAFT_KEY) === "1" && hasMeaningfulDraft(resumeData);
    csOpenModal("Current Draft", hasDraft ? `
      <div class="cs-empty-state"><span>📝</span><h3>Your draft is saved</h3><p>Continue where you left off, or remove this draft.</p>
      <div class="cs-modal-actions"><button type="button" data-continue-draft>Continue Draft</button><button type="button" class="cs-danger" data-remove-draft>Remove Draft</button></div></div>` :
      `<div class="cs-empty-state"><h3>No current draft</h3><p>Start creating a resume to see your draft here.</p><button type="button" data-create-resume>Create Now</button></div>`);
}
const templateCatalog = [
 ["ivory-elegance","Ivory Elegance","Serif · Editorial"],["royal-navy","Royal Navy","Classic · Corporate"],
 ["soft-beige","Soft Beige","Minimal · Warm"],["sage-modern","Sage Modern","Modern · Clean"],
 ["burgundy-prestige","Burgundy Prestige","Elegant · Serif"],["violet-prestige","Violet Prestige","Creative · Refined"],
 ["olive-classic","Olive Classic","Traditional · Calm"],["rose-minimal","Rose Minimal","Minimal · Soft"],
 ["forest-executive","Forest Executive","Executive · Structured"],["monochrome-elite","Monochrome Elite","Modern · Monochrome"],
 ["ivory-elegance","Editorial Ivory","Editorial · Serif"],["royal-navy","Executive Navy","Executive · Sans"],
 ["soft-beige","Warm Minimal","Minimal · Rounded"],["sage-modern","Nordic Sage","Nordic · Clean"],
 ["burgundy-prestige","Prestige","Formal · Serif"],["violet-prestige","Modern Violet","Modern · Geometric"],
 ["olive-classic","Olive Editorial","Editorial · Classic"],["rose-minimal","Blush Minimal","Minimal · Rounded"],
 ["forest-executive","Evergreen","Corporate · Serif"],["monochrome-elite","Mono Grid","Grid · Modern"],
 ["royal-navy","Corporate Blue","Corporate · Compact"],["ivory-elegance","Classic Column","Two-column · Serif"],
 ["sage-modern","Fresh Graduate","Graduate · Modern"],["soft-beige","Studio Clean","Clean · Sans"],
 ["burgundy-prestige","Heritage","Traditional · Serif"],["violet-prestige","Creative Profile","Creative · Sidebar"],
 ["forest-executive","Leadership","Executive · Two-column"],["rose-minimal","Soft Accent","Minimal · Accent"],
 ["monochrome-elite","ATS Focus","ATS · Single-column"],["olive-classic","Academic","Academic · Structured"]
];
function openTemplateStudio() {
    const cards = templateCatalog.map((t,i)=>`<article class="cs-template-option">
      <div class="cs-template-swatch swatch-${t[0]}"><b>${escapeHTML(t[1])}</b><span>YOUR NAME</span><i></i><i></i><i></i></div>
      <strong>${escapeHTML(t[1])}</strong><small>${escapeHTML(t[2])}</small>
      <button type="button" data-view-template="${i}">View Template</button>
    </article>`).join("");
    csOpenModal("Template Studio", `<p class="cs-modal-subtitle">Explore 30 professional designs. Select a design to use its matching resume layout.</p><div class="cs-template-catalog">${cards}</div>`);
}
function showTemplateDetails(index) {
    const t=templateCatalog[index]; if(!t) return;
    csOpenModal("View Template", `<div class="cs-template-large swatch-${t[0]}"><h2>${escapeHTML(t[1])}</h2><p>YOUR NAME · ${escapeHTML(t[2])}</p><hr><h3>PROFILE</h3><p>Professional summary and career objective.</p><h3>EDUCATION & EXPERIENCE</h3><p>Structured sections with clear hierarchy.</p><h3>SKILLS</h3><p>Relevant skills and achievements.</p></div><p class="cs-modal-subtitle">This design uses the ${escapeHTML(TEMPLATE_LABELS[t[0]])} layout engine.</p><button type="button" data-use-template="${index}">Generate Resume Using This Template</button>`);
}
function openSettings() {
    csOpenModal("Settings", `<div class="cs-settings-block"><h3>Workspace Theme</h3><p>Choose a colour combination for Career Studio.</p><div class="cs-settings-themes">
    <button data-theme="navy">Navy Blue · Baby Blue · Silver</button><button data-theme="pastel">Baby Blue · Baby Pink · Rose Gold</button>
    <button data-theme="lavender">Deep Lavender · Pastel Lavender · Silver</button><button data-theme="gold">Dark Yellow · Maroon · Silver</button>
    <button data-theme="green">Dark Green · Silver</button><button data-theme="pink">Pink Shades · Rose Gold</button></div>
    <h3>Profile</h3><button type="button" data-profile-open>Update Profile</button>
    <h3>Subscription</h3><p>Subscription and premium controls are reserved for a future release.</p></div>`);
}
function openProfile() {
    const saved=JSON.parse(localStorage.getItem(CS_PROFILE_KEY)||"{}");
    csOpenModal("Login / Profile", `<form id="csProfileForm" class="cs-profile-form">
      <label>Name<input name="name" required value="${escapeHTML(saved.name||"")}" minlength="2"></label>
      <label>Email<input name="email" type="email" required value="${escapeHTML(saved.email||"")}"></label>
      <label>Date of Birth<input name="dob" type="date" required value="${escapeHTML(saved.dob||"")}"></label>
      <label>Role<input name="role" required value="${escapeHTML(saved.role||"")}" minlength="2"></label>
      <button type="submit">Save Profile</button></form>`);
    getElement("csProfileForm")?.addEventListener("submit", e=>{
      e.preventDefault(); const f=e.currentTarget;
      if(!f.reportValidity()) return;
      const data=Object.fromEntries(new FormData(f).entries());
      if(new Date(data.dob)>=new Date(new Date().toDateString())) { f.elements.dob.setCustomValidity("Date of birth must be in the past."); f.reportValidity(); return; }
      localStorage.setItem(CS_PROFILE_KEY,JSON.stringify(data)); csCloseModal(); showDashboardNotice("Profile details saved on this device.");
    });
}
function applyTheme(theme) {
    const themes = {
      navy: { accent:"#79bdf3", deep:"#0b2854", surface:"#eaf4ff", soft:"#d5e7fa", ink:"#10264a", border:"#c9ddf5", label:"Navy Blue & Baby Blue (Silver)" },
      sky: { accent:"#55b7f1", deep:"#123d70", surface:"#edf8ff", soft:"#cfeaff", ink:"#123456", border:"#b9dcf5", label:"Sky Blue & Cloud White (Silver)" },
      lavender: { accent:"#b5a0ed", deep:"#514078", surface:"#f5f2fc", soft:"#ded4f7", ink:"#35294f", border:"#d7c9ef", label:"Deep Lavender & Pastel Lavender (Silver)" },
      gold: { accent:"#d8b75d", deep:"#632b3a", surface:"#f8f6ef", soft:"#ead9b4", ink:"#49323a", border:"#e5d4b0", label:"Dark Yellow & Maroon (Silver)" },
      sage: { accent:"#93b89b", deep:"#203d31", surface:"#f1f6f1", soft:"#d7e5da", ink:"#263e32", border:"#cbdccf", label:"Sage Green & Silver" },
      rose: { accent:"#e5a4bd", deep:"#8a4963", surface:"#fff5f8", soft:"#f2d3df", ink:"#573344", border:"#edcbd9", label:"Pink Shades & Rose Gold" },
      pastel: { accent:"#8fcdf4", deep:"#e9a9c2", surface:"#f4f8fc", soft:"#f7dce8", ink:"#54384a", border:"#f0cddd", label:"Baby Blue & Baby Pink (Rose Gold)" },
      green: { accent:"#8db39b", deep:"#173f32", surface:"#f1f6f1", soft:"#d7e5da", ink:"#263e32", border:"#cbdccf", label:"Dark Green & Silver" },
      pink: { accent:"#e5a4bd", deep:"#8a4963", surface:"#fff5f8", soft:"#f2d3df", ink:"#573344", border:"#edcbd9", label:"Pink Shades & Rose Gold" }
    };
    const aliases = { pastel:"sky", green:"sage", pink:"rose" };
    const key = aliases[theme] || theme;
    const c = themes[theme] || themes[key] || themes.navy;
    const root = document.documentElement;
    root.style.setProperty("--cs-accent", c.accent);
    root.style.setProperty("--cs-deep", c.deep);
    root.style.setProperty("--cs-surface", c.surface);
    root.style.setProperty("--cs-soft", c.soft);
    root.style.setProperty("--cs-ink", c.ink);
    root.style.setProperty("--cs-line", c.border);
    root.style.setProperty("--cs-card", "color-mix(in srgb, " + c.surface + " 88%, white)");
    document.body.dataset.csTheme = key;
    localStorage.setItem(CS_THEME_KEY, key);

    document.querySelectorAll("[data-theme]").forEach(button => {
        const buttonKey = aliases[button.dataset.theme] || button.dataset.theme;
        button.classList.toggle("selected", buttonKey === key);
        button.setAttribute("aria-pressed", buttonKey === key ? "true" : "false");
    });
    const current = document.querySelector(".cs-theme-current");
    if (current) current.textContent = c.label + " ✓";
}
function showPortfolioPlaceholder() {
    csOpenModal("My Portfolio", `<div class="cs-empty-state"><span>▣</span><h3>Your portfolio will appear here</h3><p>Your portfolio files and work samples will be displayed in this space in a future update.</p></div>`);
}
function updateJourneyMetrics() {
    const fields=[["progressPersonal",["fullName","role","email","phone","location","dateOfBirth"]],["progressEducation",["education"]],["progressSkills",["skills"]],["progressExperience",["experienceChoice"]]];
    const values=fields.map(([id,keys])=>{
      let n=0; keys.forEach(k=>{const v=resumeData[k]; if(Array.isArray(v)?v.length>0:!!String(v||"").trim()) n++;});
      const pct=Math.round(n/keys.length*100); const el=getElement(id); if(el)el.textContent=pct+"%"; return pct;
    });
    const overall=Math.round(values.reduce((a,b)=>a+b,0)/values.length);
    const fill=getElement("overallFill"); if(fill)fill.style.width=overall+"%";
    const label=getElement("overallText"); if(label)label.textContent="Overall Completeness: "+overall+"%";
    const score=getElement("careerScore"); if(score)score.textContent=overall;
    const count=getElement("resumeCount"); if(count)count.textContent=getSavedResumes().length;
}
document.querySelectorAll(".cs-nav button, .cs-quick-card, .cs-hero-cta, .cs-panel-heading button").forEach(btn=>{
    btn.addEventListener("click",e=>{
      const label=btn.textContent.toLowerCase();
      if(btn.dataset.goScreen==="templates" && (label.includes("my resumes")||label.includes("view all"))) { e.preventDefault(); openMyResumes(); }
      else if(btn.dataset.goScreen==="portfolio") { e.preventDefault(); showPortfolioPlaceholder(); }
      else if(btn.dataset.goScreen==="skills" && label.includes("project")) { e.preventDefault(); csOpenModal("My Projects",`<div class="cs-empty-state"><h3>My Projects</h3><p>Project management will be added in a future update.</p></div>`); }
      else if(btn.textContent.toLowerCase().includes("template studio") || btn.textContent.toLowerCase().includes("explore all")) { e.preventDefault(); openTemplateStudio(); }
    });
});
document.querySelectorAll(".cs-resume-thumb").forEach(btn=>{
    btn.addEventListener("click",e=>{e.preventDefault(); if(btn.textContent.includes("Current Draft")) openDraftManager(); else openTemplateStudio();});
});
document.querySelectorAll(".cs-profile").forEach(btn=>btn.addEventListener("click",e=>{e.preventDefault();openProfile();}));
document.querySelectorAll('[data-dashboard-action="settings"]').forEach(btn=>btn.addEventListener("click",e=>{e.preventDefault();openSettings();}));
document.querySelectorAll('[data-dashboard-action="journey"]').forEach(btn=>btn.addEventListener("click",e=>{e.preventDefault();getElement("csJourneyPanel")?.scrollIntoView({behavior:"smooth"});}));
document.querySelectorAll('[data-dashboard-action="analyzer"]').forEach(btn=>btn.addEventListener("click",e=>{e.preventDefault();csOpenModal("Resume Analyzer",`<div class="cs-empty-state"><h3>Resume analysis</h3><p>Complete your resume to unlock a full content and ATS review. Your current profile completeness is ${getElement("overallText")?.textContent||"0%"}.</p></div>`);}));
document.querySelectorAll('[data-dashboard-action="premium"]').forEach(btn=>btn.addEventListener("click",e=>{e.preventDefault();csOpenModal("Career Studio Premium",`<div class="cs-empty-state"><h3>Premium is coming soon</h3><p>Subscription features are reserved for a future release.</p></div>`);}));
csModalContent?.addEventListener("click",e=>{
    const b=e.target.closest("button"); if(!b)return;
    if(b.hasAttribute("data-create-resume")){csCloseModal();showScreen("templates");return;}
    if(b.hasAttribute("data-continue-draft")){csCloseModal();showScreen("personal");return;}
    if(b.hasAttribute("data-remove-draft")){
      if(confirm("Remove the current draft? This cannot be undone.")){clearCurrentDraft();window.location.reload();}
      return;
    }
    if(b.dataset.openSaved){
      const record=getSavedResumes().find(r=>r.id===b.dataset.openSaved); if(!record)return;
      resumeData=structuredClone(record.data); selectedTemplate=record.template; saveState(); restoreApplication(); csCloseModal();
      Promise.resolve(renderResume()).then(()=>showScreen("preview")).catch(err=>{console.error(err);showScreen("ready");});
      return;
    }
    if(b.dataset.viewTemplate!==undefined){showTemplateDetails(Number(b.dataset.viewTemplate));return;}
    if(b.dataset.useTemplate!==undefined){
      const t=templateCatalog[Number(b.dataset.useTemplate)]; if(!t)return;
      updateTemplateSelection(t[0]); csCloseModal(); showScreen("templates"); return;
    }
    if(b.hasAttribute("data-profile-open")){openProfile();return;}
});
function initializeCountryCodes() {
    const select=getElement("countryCode"), search=getElement("countrySearch"); if(!select)return;
    const countries=[
      ["India","+91",10],["United States","+1",10],["Canada","+1",10],["United Kingdom","+44",10],["Australia","+61",9],
      ["New Zealand","+64",9],["United Arab Emirates","+971",9],["Saudi Arabia","+966",9],["Pakistan","+92",10],
      ["Bangladesh","+880",10],["Sri Lanka","+94",9],["Nepal","+977",10],["Singapore","+65",8],["Malaysia","+60",9],
      ["Germany","+49",10],["France","+33",9],["Italy","+39",10],["Spain","+34",9],["Netherlands","+31",9],
      ["Switzerland","+41",9],["Ireland","+353",9],["South Africa","+27",9],["Nigeria","+234",10],["Kenya","+254",9],
      ["Japan","+81",10],["China","+86",11],["South Korea","+82",10],["Brazil","+55",11],["Mexico","+52",10],
      ["Argentina","+54",10],["Turkey","+90",10],["Russia","+7",10],["Indonesia","+62",10],["Philippines","+63",10],
      ["Thailand","+66",9],["Vietnam","+84",9],["Qatar","+974",8],["Kuwait","+965",8],["Oman","+968",8],
      ["Bahrain","+973",8],["Egypt","+20",10],["Ghana","+233",9],["Uganda","+256",9],["Tanzania","+255",9],
      ["Norway","+47",8],["Sweden","+46",9],["Denmark","+45",8],["Finland","+358",9],["Portugal","+351",9]
    ];
    function render(filter=""){
      select.replaceChildren();
      countries.filter(c=>c[0].toLowerCase().includes(filter.toLowerCase())||c[1].includes(filter)).forEach(c=>{
        const o=document.createElement("option");o.value=c[1];o.textContent=`${c[0]} (${c[1]})`;o.dataset.length=c[2];select.append(o);
      });
      if([...select.options].some(o=>o.value==="+91"))select.value="+91";
    }
    render(); search?.addEventListener("input",()=>render(search.value));
    select.addEventListener("change",()=>{const len=select.selectedOptions[0]?.dataset.length;getElement("phone").maxLength=Number(len)||15;getElement("phone").placeholder=len?`Enter ${len} digits`:"Enter phone number";getElement("phoneValidationHint").textContent=len?`Enter exactly ${len} digits for ${select.selectedOptions[0].textContent}.`:"Enter a valid phone number.";});
    select.dispatchEvent(new Event("change"));
    getElement("phone")?.addEventListener("input",e=>{e.target.value=e.target.value.replace(/\D/g,"");});
}
initializeCountryCodes();
if(getElement("dateOfBirth"))getElement("dateOfBirth").max=new Date().toISOString().split("T")[0];
const storedTheme=localStorage.getItem(CS_THEME_KEY); applyTheme(storedTheme || "navy");
updateJourneyMetrics();


/* Final dashboard routing and persistent dashboard metrics */
function updateCareerStudioDashboard() {
    const total = getSavedResumes().length;
    const count = getElement("resumeCount"); if (count) count.textContent = total;
    const hasDraft = localStorage.getItem(ACTIVE_DRAFT_KEY) === "1" && hasMeaningfulDraft(resumeData);
    const draft = getElement("draftStatus"); if (draft) draft.textContent = hasDraft ? "Continue draft →" : "Start building →";
    const draftCard = document.querySelector(".cs-resume-thumb");
    const draftTitle = draftCard?.querySelector("strong");
    if (draftTitle) draftTitle.textContent = hasDraft ? "Current Draft" : "No Draft Yet";
    updateJourneyMetrics();
}
document.addEventListener("click", function(e) {
    const button=e.target.closest("button"); if(!button)return;
    if(button.hasAttribute("data-theme")) {
      e.preventDefault(); e.stopImmediatePropagation(); applyTheme(button.dataset.theme); return;
    }
    if(button.closest("#dashboardScreen")) {
      const label=button.textContent.toLowerCase();
      if(button.matches(".cs-profile")) { e.preventDefault();e.stopImmediatePropagation();openProfile();return; }
      if(button.matches(".cs-bell")) { e.preventDefault();e.stopImmediatePropagation();showDashboardNotice("You're all caught up. New career updates will appear here.");return; }
      if(button.dataset.dashboardAction==="settings") {e.preventDefault();e.stopImmediatePropagation();openSettings();return;}
      if(button.dataset.dashboardAction==="analyzer") {e.preventDefault();e.stopImmediatePropagation();csOpenModal("Resume Analyzer",`<div class="cs-empty-state"><h3>Resume analysis</h3><p>Profile completeness is ${getElement("overallText")?.textContent||"0%"}. Full ATS analysis is a future module.</p></div>`);return;}
      if(button.dataset.dashboardAction==="journey") {e.preventDefault();e.stopImmediatePropagation();getElement("csJourneyPanel")?.scrollIntoView({behavior:"smooth"});return;}
      if(button.dataset.dashboardAction==="premium") {e.preventDefault();e.stopImmediatePropagation();csOpenModal("Premium",`<div class="cs-empty-state"><h3>Premium is coming soon</h3><p>Subscription options are reserved for a future release.</p></div>`);return;}
      if(button.dataset.goScreen==="portfolio") {e.preventDefault();e.stopImmediatePropagation();showPortfolioPlaceholder();return;}
      if(button.dataset.goScreen==="skills" || label.includes("my projects")) {e.preventDefault();e.stopImmediatePropagation();csOpenModal("My Projects",`<div class="cs-empty-state"><h3>Coming in a future update</h3><p>Project management is being reserved for a later release.</p></div>`);return;}
      if(label.includes("my resumes") || label.includes("view all")) {e.preventDefault();e.stopImmediatePropagation();openMyResumes();return;}
      if(label.includes("template studio") || label.includes("explore all") || button.dataset.templatePick) {e.preventDefault();e.stopImmediatePropagation();openTemplateStudio();return;}
      if(label.includes("current draft")) {e.preventDefault();e.stopImmediatePropagation();openDraftManager();return;}
      if(button.dataset.goScreen==="templates") {e.preventDefault();e.stopImmediatePropagation();showScreen("templates");return;}
    }
}, true);
csModalContent?.addEventListener("click", e=>{
    const b=e.target.closest("[data-theme]"); if(b){applyTheme(b.dataset.theme);return;}
});
