' WUST OJ Booster - Portable Launcher
' Double-click to start local proxy and open Edge app window.
On Error Resume Next
Set ws = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(WScript.ScriptFullName)
py = root & "\pythonw.exe"
script = root & "\proxy.py"
If Not fso.FileExists(py) Then
    MsgBox "pythonw.exe not found. Extract the whole package first.", 16, "WUST OJ Booster"
    WScript.Quit
End If
If Not fso.FileExists(script) Then
    MsgBox "proxy.py not found. Extract the whole package first.", 16, "WUST OJ Booster"
    WScript.Quit
End If
ws.Run """" & py & """ """ & script & """", 0, False
