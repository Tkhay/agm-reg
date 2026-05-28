document.addEventListener("DOMContentLoaded", function () {
  const alumnusSearch = document.getElementById("alumnusSearch");
  const autocompleteDropdown = document.getElementById("autocompleteDropdown");
  const verificationGroup = document.getElementById("verificationGroup");
  const yearGroupPin = document.getElementById("yearGroupPin");
  const btnSubmitAttendance = document.getElementById("btnSubmitAttendance");

  let selectedAlumnusId = null;
  let selectedAlumnusName = "";

  // Client-side search — debounced, proxied through /api/search
  let debounceTimer;
  alumnusSearch.addEventListener("input", function () {
    clearTimeout(debounceTimer);
    const query = this.value.trim();

    if (query.length < 3) {
      autocompleteDropdown.classList.add("d-none");
      return;
    }

    debounceTimer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((res) => {
          if (!res.ok) throw new Error(`Search failed (HTTP ${res.status})`);
          return res.json();
        })
        .then((results) => renderDropdown(results))
        .catch((err) => {
          console.error("Search error:", err.message);
          renderDropdown([]);
        });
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

  // Dismiss dropdown when clicking outside
  document.addEventListener("click", function (e) {
    if (
      !alumnusSearch.contains(e.target) &&
      !autocompleteDropdown.contains(e.target)
    ) {
      autocompleteDropdown.classList.add("d-none");
    }
  });

  // Enable submit only when 4 digits are entered
  yearGroupPin.addEventListener("input", function () {
    if (this.value.trim().length === 4) {
      btnSubmitAttendance.removeAttribute("disabled");
    } else {
      btnSubmitAttendance.setAttribute("disabled", "true");
    }
  });

  // Submit attendance via secure /api/checkin proxy
  btnSubmitAttendance.addEventListener("click", function () {
    const pinValue = yearGroupPin.value.trim();

    btnSubmitAttendance.setAttribute("disabled", "true");
    btnSubmitAttendance.innerText = "Verifying details...";

    fetch("/api/checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recordId: parseInt(selectedAlumnusId),
        name: selectedAlumnusName,
        yearGroup: parseInt(pinValue),
      }),
    })
      .then(async (response) => {
        let data = null;
        const contentType = response.headers.get("Content-Type") || "";

        if (contentType.includes("application/json")) {
          try {
            data = await response.json();
          } catch {
            data = { error: "Unexpected response from server" };
          }
        } else {
          const text = await response.text();
          data = { error: text || `HTTP ${response.status}` };
        }

        if (response.ok && data?.status === "Success") {
          alert(`🎉 Check-in Successful! Welcome back, Senior ${selectedAlumnusName}!`);
          location.reload();
          return;
        }

        // Surface the error message from the server (wrong PIN, already attended, etc.)
        const reason = data?.error || data?.message || `HTTP ${response.status}`;
        console.error("Check-in failed:", response.status, reason);
        alert(`❌ Check-in failed: ${reason}`);

        btnSubmitAttendance.removeAttribute("disabled");
        btnSubmitAttendance.innerText = "Confirm My Attendance";
      })
      .catch((err) => {
        console.error("Network error:", err.message);
        alert(`⚠️ Network issue. ${err?.message || "Check your internet connection."}`);
        btnSubmitAttendance.removeAttribute("disabled");
        btnSubmitAttendance.innerText = "Confirm My Attendance";
      });
  });
});
