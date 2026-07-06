import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from 'expo-file-system/legacy';

// Utility to encode string to base64 for Basic Auth
const base64Encode = (str: string) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let output = '';
  for (let block = 0, charCode, i = 0, map = chars;
    str.charAt(i | 0) || (map = '=', i % 1);
    output += map.charAt(63 & block >> 8 - i % 1 * 8)) {
    charCode = str.charCodeAt(i += 3 / 4);
    if (charCode > 0xFF) {
      throw new Error("'base64Encode' failed: The string to be encoded contains characters outside of the Latin1 range.");
    }
    block = block << 8 | charCode;
  }
  return output;
};

// const apiUrlAuth = "http://115.187.62.16:8005/VYOMAUMSRestAPI/api/auth";
// const apiUrlUser = "http://115.187.62.16:8005/VYOMAUMSRestAPI/api/user";
// const apiUrlAdmin = "http://115.187.62.16:8005/VYOMAUMSRestAPI/api/admin";

const apiUrlAuth = "https://vigpl.com/VYOMAUMSRestAPI/api/auth";
const apiUrlUser = "https://vigpl.com/VYOMAUMSRestAPI/api/user";
const apiUrlAdmin = "https://vigpl.com/VYOMAUMSRestAPI/api/admin";

// In-memory cache for the token to avoid excessive AsyncStorage reads
let cachedToken: string | null = null;

export async function generateToken(username?: string, password?: string) {
  // If credentials are provided, we are generating a NEW token (usually during login)
  if (username && password) {
    const credentials = `${username}:${password}`;
    const encodedCredentials = base64Encode(credentials);
    const authHeader = `Basic ${encodedCredentials}`;

    const url = `${apiUrlAuth}/generateToken`;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: authHeader,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Invalid username or password");
        }     

        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      const token = data?.data?.access_token;

      if (token) {
        cachedToken = token;
        await AsyncStorage.setItem("auth_token", token);
      }
      return token;
    } catch (error) {
      console.log("Error generating token:", error);
      throw error;
    }
  }

  // Otherwise, use the cached token or retrieve from AsyncStorage
  if (cachedToken) return cachedToken;

  const storedToken = await AsyncStorage.getItem("auth_token");
  if (storedToken) {
    cachedToken = storedToken;
    return storedToken;
  }

  return null;
}

// Helper to clear token on logout
export async function clearAuthToken() {
  cachedToken = null;
  await AsyncStorage.removeItem("auth_token");
  
}

export async function authenticateUser(username: string, password: string) {
  const url = `${apiUrlUser}/authentication`;

  console.log("Authenticating with username:", username, "and password:", password);
  try {
    // Generate a fresh token using the provided credentials
    const token = await generateToken(username, password);
  

    if (!token) {
      throw new Error("Failed to generate authentication token");
    }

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
      if (response.status === 401) {
        throw new Error("Invalid username or password");
      }
      throw new Error(`Authentication failed: ${response.status}`);
    }

    const data = await response.json();
    return data;
  }catch (error) {
    console.log("Error during user authentication:", error);
    throw error;
  }
}

// -----------------------------------------------------------------------------
// SECURE FETCH WRAPPER FOR AUTO-RELOGIN
// -----------------------------------------------------------------------------
export async function secureFetch(url: string, options: RequestInit = {}) {
  let response = await fetch(url, options);

  
  if (response.status === 401) {
    console.log("[secureFetch] 401 Unauthorized detected. Attempting to silent auto-relogin...");
    const email = await AsyncStorage.getItem('saved_email');
    const password = await AsyncStorage.getItem('saved_password');

    if (email && password) {
       console.log("[secureFetch] Credentials found. Re-authenticating...");
       try {
         // Auto login to refresh token. Note: generateToken updates 'cachedToken' and AsyncStorage
         const newToken = await generateToken(email, password);
         if (newToken) {
             console.log("[secureFetch] Retrying original request with new token.");
             const newHeaders = new Headers(options.headers || {});
             newHeaders.set('Authorization', `Bearer ${newToken}`);
             response = await fetch(url, { ...options, headers: newHeaders });
         } else {
             console.warn("[secureFetch] Silent auto-relogin failed: No new token returned.");
         }
       } catch (err) {
         console.warn("[secureFetch] Silent auto-relogin failed:", err);
       }
    } else {
       console.log("[secureFetch] No credentials in AsyncStorage for auto-relogin.");
    }
  }
  
  return response;
}
// -----------------------------------------------------------------------------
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
    const token = await generateToken();
    console.log("My Data:-" + JSON.stringify({
      emp_id,
      latitude,
      longitude,
      in_out_activity,
      remarks,
      attendanceType,
    }));

    const response = await secureFetch(url, {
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

    console.log("[API] setAttendance Response DATA:", JSON.stringify(data));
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
    const token = await generateToken();
    const response = await secureFetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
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
    const token = await generateToken();

    const response = await secureFetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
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
    const token = await generateToken();

    const response = await secureFetch(url, {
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
      leave_session_type: isHalfDay ? halfDaySession : 0 // Expecting 1 for First Half, 2 for Second Half, 0 otherwise
    })

    console.log("saveEmpLeaveRequest raw:", raw);

    const response = await secureFetch(url, {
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
    const token = await generateToken();

    const response = await secureFetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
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
    const token = await generateToken();
    const myHeaders = new Headers();
    myHeaders.append("accept", "*/*");
    myHeaders.append("Authorization", `Bearer ${token}`);

    const requestOptions = {
      method: "GET",
      headers: myHeaders,
    } as RequestInit;

    const response = await secureFetch(url, requestOptions);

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
    const token = await generateToken();

    const response = await secureFetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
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
    const token = await generateToken();

    const response = await secureFetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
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
    const token = await generateToken(); // assumes generateToken() is available

    const myHeaders = new Headers();
    myHeaders.append("accept", "*/*");
    myHeaders.append("Content-Type", "application/json");
    myHeaders.append("Authorization", `Bearer ${token}`);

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

    const response = await secureFetch(url, requestOptions);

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
    const token = await generateToken();

    const response = await secureFetch(url, {
      method: "POST", // Assuming it's a POST request like other admin calls
      headers: {
        Authorization: `Bearer ${token}`,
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
    const token = await generateToken();

    const response = await secureFetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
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
    const token = await generateToken();
    const response = await secureFetch(url, {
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
    const token = await generateToken();
    let base64Image = null;

    if (imageUri && status !== 3) {
      try {
        base64Image = await FileSystem.readAsStringAsync(imageUri, {
          encoding: 'base64',
        });
      } catch (readError) {
        console.error("Error reading image file:", readError);
        throw new Error("Could not read image file");
      }
    }

    const payload = {
      emp_id: emp_id,
      image_status: status,
      emp_img: base64Image
    };

    console.log("[API] Uploading profile image with payload:", { ...payload, emp_img: base64Image ? "base64..." : null });

    const response = await secureFetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "accept": "*/*",
      },
      body: JSON.stringify(payload),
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
    const token = await generateToken();

    const response = await secureFetch(url, {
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

export async function resetUserPassword(user_name: string, old_password: string, new_password: string) {
  const url = `${apiUrlUser}/resetUserPassword`;
  try {
    const response = await secureFetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        accept: "*/*",
      },
      body: JSON.stringify({
        user_name,
        old_password,
        new_password,
      }),
    });

    if (response.status === 401) {
      return { status: 4, message: "Unauthorized" };
    }

    const data = await response.json();

    return data;
  } catch (error) {
    console.error("Error resetting password:", error);
    throw error;
  }
}
