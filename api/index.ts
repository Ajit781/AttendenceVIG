

const authCredentials = "Basic dGVzdDAwMDE6YWRtaW5AMTIz";
const apiUrlAuth = "http://115.187.62.16:8005/VYOMAUMSRestAPI/api/auth";
const apiUrlUser = "http://115.187.62.16:8005/VYOMAUMSRestAPI/api/user";
const apiUrlAdmin = "http://115.187.62.16:8005/VYOMAUMSRestAPI/api/admin";

// const apiUrlAuth = "https://vigpl.com/VYOMAUMSRestAPI/api/auth";
// const apiUrlUser = "https://vigpl.com/VYOMAUMSRestAPI/api/user";
// const apiUrlAdmin = "https://vigpl.com/VYOMAUMSRestAPI/api/admin";


export async function generateToken() {
  console.log(apiUrlAuth);
  const url = `${apiUrlAuth}/generateToken`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: authCredentials,
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data?.data?.access_token;
  } catch (error) {
    console.log("Error generating token:", error);
    throw error;
  }
}

export async function authenticateUser(username: string, password: string) {
  const url = `${apiUrlUser}/authentication`;

  console.log("Authenticating with username:", username, "and password:", password);
  try {
    const tokenData = await generateToken();
    const token = tokenData?.token || tokenData;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        username,
        password,
      }),
    });

    console.log("Authentication response:", response);

    if (!response.ok) {
      throw new Error(`Authentication failed: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.log("Error during user authentication:", error);
    throw error;
  }
}

export async function setAttendance(
  emp_id: string,
  latitude: number,
  longitude: number,
  in_out_activity: string,
  remarks: string,
  attendanceType: number | null
) {
  const url = `${apiUrlUser}/setAttendance`;

  console.log("break", in_out_activity);

  try {
    const tokenData = await generateToken();
    const token = tokenData?.token || tokenData;
    console.log("My Data:-" + JSON.stringify({
      emp_id,
      latitude,
      longitude,
      in_out_activity,
      remarks,
      attendanceType,
    }));

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        emp_id,
        latitude,
        longitude,
        in_out_activity,
        remarks,
        attendanceType,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    if (!response.ok) {
      throw new Error(`Failed to set attendance: ${response.status}`);
    }

    const data = await response.json();

    console.log("break", data);
    return data;
  } catch (error) {
    console.log("Error setting attendance:", error);
    throw error;
  }
}

export async function getEmpAttendanceDetailsByEmpID(
  empid: string,
  viewLimit = 100
) {
  const url = `${apiUrlUser}/getEmpAttendanceDetailsByEmpID`;

  try {
    const tokenData = await generateToken();

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        emp_id: empid,
        view_limit: viewLimit,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch attendance details: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.log("Error fetching employee attendance details:", error);
    throw error;
  }
}

export async function getUserDetailsByUserID(userID: string) {
  const url = `${apiUrlUser}/getUserDetailsByUserID`;
  try {
    const tokenData = await generateToken();

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        user_id: userID,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch user details: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.log("Error fetching user details by ID:", error);
    throw error;
  }
}

export async function getEmployeeDashboardDetails(
  emp_id: string,
  month: number,
  year: number
) {
  const url = `${apiUrlUser}/getEmployeeDashboardDetails`;

  try {
    const tokenData = await generateToken();
    const token = tokenData?.token || tokenData;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        emp_id,
        month,
        year,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch dashboard details: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.log("Error fetching user dashboard details:", error);
    throw error;
  }
}

export async function saveEmpLeaveRequest(
  emp_id: string,
  leave_type_id: number,
  fromDate: string,
  toDate: string,
  leave_reason: string,
  isHalfDay: boolean,
  halfDaySession: number
) {
  const url = `${apiUrlUser}/saveEmpLeaveRequest`;
  try {
    const tokenData = await generateToken();

    const raw = JSON.stringify({
      emp_id: emp_id,
      org_id: 1,
      leave_type_id: leave_type_id,
      leave_from_date: fromDate,
      leave_to_date: toDate,
      leave_reason: leave_reason,
      is_half_day: isHalfDay ? 1 : 0,
      half_day_session: halfDaySession, // Expecting 1 for First Half, 2 for Second Half, 0 otherwise
    })

    console.log("saveEmpLeaveRequest raw:", raw);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: raw,
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    if (!response.ok) {
      throw new Error(`Failed to save leave request: ${response.status}`);
    }

    const data = await response.json();

    console.log("saveEmpLeaveRequest response data:", data);
    return data;
  } catch (error) {
    console.log("Error saving user leave details:", error);
    throw error;
  }
}



export async function leaveCount(emp_id: string) {
  const url = `${apiUrlUser}/getEmployeeLeaveSummary`;

  console.log("leaveCount emp_id:", emp_id);
  try {
    const tokenData = await generateToken();

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        emp_id: emp_id,
        org_id: 1,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch leave summary: ${response.status}`);
    }


    const data = await response.json();

    console.log("leave", data);
    return data;
  } catch (error) {
    console.log("Error fetching leave summary:", error);
    throw error;
  }
}

export async function leaveCountPolicy() {
  const url = `${apiUrlAdmin}/getOrgLeavePolicy?OrgID=1`;
  try {
    const tokenData = await generateToken();
    const myHeaders = new Headers();
    myHeaders.append("accept", "*/*");
    myHeaders.append("Authorization", `Bearer ${tokenData}`);

    const requestOptions = {
      method: "GET",
      headers: myHeaders,
    } as RequestInit;

    const response = await fetch(url, requestOptions);

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    const data = await response.json();

    return data;
  } catch (error) {
    console.log("Error fetching leave policy:", error);
    throw error;
  }
}

export async function leaveReasonList(emp_id: string) {
  const url = `${apiUrlUser}/getEmployeeLeaveRequestListByEmpID`;

  try {
    const tokenData = await generateToken();

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        employee_id: emp_id,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.log("Error fetching leave requests:", error);
    throw error;
  }
}


export async function getOrgLeaveType() {
  const url = `${apiUrlAdmin}/getOrgLeaveType`;

  try {
    const tokenData = await generateToken();

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        "org_id": 0,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.log("Error fetching leave requests:", error);
    throw error;
  }
}


export async function getCheckInTime(employee_id: string, user_id: string) {
  const url = `${apiUrlUser}/getUserCheckintime`;
  try {
    const tokenData = await generateToken(); // assumes generateToken() is available

    const myHeaders = new Headers();
    myHeaders.append("accept", "*/*");
    myHeaders.append("Content-Type", "application/json");
    myHeaders.append("Authorization", `Bearer ${tokenData}`);

    const raw = JSON.stringify({
      employee_id: employee_id,
      user_id: user_id,
    });

    const requestOptions: RequestInit = {
      method: "POST",
      headers: myHeaders,
      body: raw,
      redirect: "follow",
    };

    const response = await fetch(url, requestOptions);

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    const text = await response.json();
    console.log("break", text);
    return text;
  } catch (error) {
    console.error("Error fetching check-in time:", error);
    throw error;
  }
}

export async function downloadholidaylist() {
  const url = `${apiUrlAdmin}/getOrgHolidayList`; // Assuming this is the endpoint for holiday list

  try {
    const tokenData = await generateToken();

    const response = await fetch(url, {
      method: "POST", // Assuming it's a POST request like other admin calls
      headers: {
        Authorization: `Bearer ${tokenData}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        org_id: 0, // Assuming a default org_id, similar to getOrgLeaveType
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error downloading holiday list:", error);
    throw error;
  }
}

export async function downloadHolidayList(listyear: number) {

  console.log("downloadHolidayList listyear:", listyear);


  const url = `${apiUrlAdmin}/getOfficialHolidayList`;

  try {
    const tokenData = await generateToken();

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData}`,
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        org_id: 1,
        holiday_year: listyear,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    console.log("downloadHolidayList response:", response);

    const data = await response.json();
    console.log("downloadHolidayList data:", data);
    return data;
  } catch (error) {
    console.error("Error downloading holiday list:", error);
    throw error;
  }
}



export async function savePushToken(emp_id: string, notification_token: string) {
  // Dummy endpoint - replace with real URL later
  const url = `${apiUrlUser}/saveNotificationTokenByEmpID`;

  console.log(`[PushToken] Attempting to save token for employee ${emp_id}:`, notification_token);

  try {
    const tokenData = await generateToken();
    const token = tokenData?.token || tokenData;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ emp_id, notification_token }),
    });

    if (response.status === 401) {
      throw new Error("Unauthorized");
    }

    if (!response.ok) {
      throw new Error("Network response was not ok");
    }

    const data = await response.json();
    console.log("savePushToken data:", data);
    return data;
  } catch (error) {
    console.log("Error saving push token:", error);
    throw error;
  }
}

export async function uploadProfileImage(emp_id: string, imageUri: string | null, status: number) {
  const url = `${apiUrlAdmin}/saveEmpPersonalImage`;
  console.log(`[API] Processing profile image for ${emp_id}. Status: ${status}, URI: ${imageUri}`);

  try {
    const tokenData = await generateToken();
    const token = tokenData?.token || tokenData;

    const formData = new FormData();

    // Only append image if one is provided (Status 1 or 2)
    if (imageUri && status !== 3) {
      const filename = imageUri.split('/').pop() || 'profile.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      formData.append('emp_img', {
        uri: imageUri,
        name: filename,
        type: type,
      } as any);
    }

    // applicationDetails part
    const applicationDetails = JSON.stringify({
      emp_id: emp_id,
      image_status: status
    });

    formData.append('applicationDetails', applicationDetails);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "accept": "*/*",
      },
      body: formData,
    });

    if (response.status === 401) {
      throw new Error("Unauthorized");
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Operation failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log("uploadProfileImage response:", data);
    return data;
  } catch (error) {
    console.error("Error processing profile image:", error);
    throw error;
  }
}

export async function deleteProfileImage(emp_id: string) {
  // Dummy implementation
  console.log(`[API] Deleting profile image for ${emp_id}`);
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ status: 200, message: "Profile image deleted successfully" });
    });
  });
}

export async function getImgAsBase64ByFileName(fileName: string) {
  const url = `${apiUrlAdmin}/getImgAsBase64ByFileName/${fileName}`;
  console.log(`[API] Fetching base64 image for: ${fileName}`);

  try {
    const tokenData = await generateToken();
    const token = tokenData?.token || tokenData;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "accept": "*/*",
      },
    });

    if (response.status === 401) {
      throw new Error("Unauthorized");
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Fetch failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log("getImgAsBase64ByFileName data:", data);
    // Use text() because the response is likely a raw base64 string
    return data;
  } catch (error) {
    console.error("Error fetching base64 image:", error);
    throw error;
  }
}
