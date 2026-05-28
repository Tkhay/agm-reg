document.addEventListener("DOMContentLoaded", function () {
  const alumnusSearch = document.getElementById("alumnusSearch");
  const autocompleteDropdown = document.getElementById("autocompleteDropdown");
  const verificationGroup = document.getElementById("verificationGroup");
  const yearGroupPin = document.getElementById("yearGroupPin");
  const btnSubmitAttendance = document.getElementById("btnSubmitAttendance");

  let selectedAlumnusId = null;
  let selectedAlumnusName = "";

  // 🔴 PASTE YOUR COPIED PUBLIC POWER AUTOMATE WEBHOOK HTTP POST URL HERE
  const FLOW_WEBHOOK_URL = "YOUR_POWER_AUTOMATE_HTTP_URL_HERE";

  // Client-side search engine logic (debounced)
  let debounceTimer;
  alumnusSearch.addEventListener("input", function () {
    clearTimeout(debounceTimer);
    const query = this.value.trim();

    if (query.length < 3) {
      autocompleteDropdown.classList.add("d-none");
      return;
    }

    debounceTimer = setTimeout(() => {
      // Local fallback array - update with your lookup data
      const sampleDatabase = [
        { id: 1, name: "Divine Kpe", year: 2010 },
        { id: 2, name: "Eric Osei", year: 2012 },
        { id: 3, name: "David Mensah", year: 2005 },
        { id: 9, name: "James Divine Acquaah", year: 1958 },
      ];

      const filteredResults = sampleDatabase.filter((item) =>
        item.name.toLowerCase().includes(query.toLowerCase()),
      );

      renderDropdown(filteredResults);
    }, 300);
  });

  function renderDropdown(results) {
    autocompleteDropdown.innerHTML = "";

    if (results.length === 0) {
      autocompleteDropdown.innerHTML = `<div class="p-3 text-muted text-center" style="font-size:0.9rem;">No member found</div>`;
      autocompleteDropdown.classList.remove("d-none");
      return;
    }

    results.forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "dropdown-item-btn";
      button.innerText = item.name;

      button.addEventListener("click", function () {
        alumnusSearch.value = item.name;
        selectedAlumnusId = item.id;
        selectedAlumnusName = item.name;

        autocompleteDropdown.classList.add("d-none");
        verificationGroup.classList.remove("d-none");
        yearGroupPin.focus();
      });

      autocompleteDropdown.appendChild(button);
    });

    autocompleteDropdown.classList.remove("d-none");
  }

  // Dismiss dropdown clicking off-target
  document.addEventListener("click", function (e) {
    if (
      !alumnusSearch.contains(e.target) &&
      !autocompleteDropdown.contains(e.target)
    ) {
      autocompleteDropdown.classList.add("d-none");
    }
  });

  // Enforce 4 digit validation logic before processing submissions
  yearGroupPin.addEventListener("input", function () {
    if (this.value.trim().length === 4) {
      btnSubmitAttendance.removeAttribute("disabled");
    } else {
      btnSubmitAttendance.setAttribute("disabled", "true");
    }
  });

  // Fire standard public payload post
  btnSubmitAttendance.addEventListener("click", function () {
    const pinValue = yearGroupPin.value.trim();

    btnSubmitAttendance.setAttribute("disabled", "true");
    btnSubmitAttendance.innerText = "Verifying details...";

    const payload = {
      recordId: parseInt(selectedAlumnusId),
      name: selectedAlumnusName,
      yearGroup: parseInt(pinValue),
    };

    fetch(FLOW_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok && data.status === "Success") {
          alert(
            `🎉 Check-in Successful! Welcome back, Senior ${selectedAlumnusName}!`,
          );
          location.reload();
        } else {
          alert(
            `❌ Verification failed: ${data.message || "The Year Group entered does not match our records."}`,
          );
          btnSubmitAttendance.removeAttribute("disabled");
          btnSubmitAttendance.innerText = "Confirm My Attendance";
        }
      })
      .catch((error) => {
        console.error("Transmission Error:", error);
        alert(
          "⚠️ Network issue routing payload. Confirm gate internet connection.",
        );
        btnSubmitAttendance.removeAttribute("disabled");
        btnSubmitAttendance.innerText = "Confirm My Attendance";
      });
  });
});
