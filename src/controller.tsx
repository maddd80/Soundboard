import React, { useRef, useState, useEffect } from 'react'
import Pad from './pad'
import InstantPad from './InstantPad'
import Recorder from './Recorder'
import ToggleSoundboard from './ToggleSoundboard'

const getIpc = () => (window as any).myIpcRenderer;

const Controller : React.FunctionComponent = () => {
    const [paths, setPaths] = useState<string[]>()
    const [padNames, setPadNames] = useState<string[]>()
    const [originalNames, setOriginalNames] = useState<string[]>()
    const [searchTerm, setSearchTerm] = useState<string>('')
    const [outputs, setOutputs] = useState<MediaDeviceInfo[]>()
    
    const [selectedPrimaryOutput, setSelectedPrimaryOutput] = useState<string>('default')
    const [selectedSecondaryOutput, setSelectedSecondaryOutput] = useState<string>('default')
    
    const [volume, setVolume] = useState<number>(1.0)
    const [virtualVolume, setVirtualVolume] = useState<number>(1.0)

    const volumeRef = useRef<HTMLInputElement>(null)
    const virtualVolumeRef = useRef<HTMLInputElement>(null)
    const soundPlaybackMapRef = useRef(new Map<string, { play: () => void, stop: () => void }>());
    const audioContextRef = useRef<AudioContext | null>(null);

    const getAudioContext = () => {
        if (!audioContextRef.current) {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            audioContextRef.current = new AudioContextClass();
        }
        return audioContextRef.current!;
    }
    
    const primaryRef = useRef<HTMLSelectElement>(null)
    const secondaryRef = useRef<HTMLSelectElement>(null)





    const handlePrimaryOutputChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedPrimaryOutput(event.currentTarget.value)
        localStorage.setItem('primary_output', event.currentTarget.value)
    }

    const handleSecondaryOutputChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedSecondaryOutput(event.currentTarget.value)
        localStorage.setItem('secondary_output', event.currentTarget.value)
    }

    const loadConfig = () => {

        // Load primary and secondary output settings

        let output_1 = localStorage.getItem('primary_output')
        if (output_1) setSelectedPrimaryOutput(output_1)

        let ref = primaryRef.current!
        var options = Array.from(ref.options)
        
        options.map((option, i) => {
            if (option.value === output_1) {
                option.selected = true
            }
            return 0
        })
        
        let output_2 = localStorage.getItem('secondary_output')
        if (output_2) setSelectedSecondaryOutput(output_2)

        ref = secondaryRef.current!
        options = Array.from(ref.options)
        
        options.map((option, i) => {
            if (option.value === output_2) {
                option.selected = true
            }
            return 0
        })

        // Load Pad File Paths and names

        let loaded_paths = localStorage.getItem("paths");
        if (loaded_paths) setPaths(JSON.parse(loaded_paths))

        let loaded_names = localStorage.getItem("names");
        if (loaded_names) setPadNames(JSON.parse(loaded_names))

        // Load Volume Sliders

        let loaded_virtualVolume = localStorage.getItem("virtualVolume")
        if (loaded_virtualVolume) {
            setVirtualVolume(parseFloat(loaded_virtualVolume))
        }
        

        let loaded_volume = localStorage.getItem("volume")
        if (loaded_volume) {
            setVolume(parseFloat(loaded_volume))
        }

    
    }

    useEffect(() => {    
        // -------------------------------
        // Primary Entrypoint: Loads all Devices and the directory selection
        // -------------------------------
        const myIpcRenderer = getIpc();
        if (!myIpcRenderer) return;

        let dir = localStorage.getItem('dir')
        if (dir) myIpcRenderer.send('APP_listFiles', dir)

        let savedState = localStorage.getItem('soundboard_enabled')
        if (savedState !== null) {
            myIpcRenderer.send('APP_setSoundboardEnabled', savedState === 'true')
        }

        const removeSoundboardStateListener = myIpcRenderer.on('APP_soundboardState', (state: boolean) => {
            localStorage.setItem('soundboard_enabled', state.toString())
        })

        navigator.mediaDevices.enumerateDevices()
            .then( devices => {
                console.log("Devices found:", devices);
                devices = devices.filter((output) => output.kind === "audiooutput")
                setOutputs(devices)
                loadConfig()
            })
            .catch(err => {
                console.error("Error enumerating devices:", err);
            })
        
        const removeListedFilesListener = myIpcRenderer.on('APP_listedFiles', (result: any) => {
           setPaths(result.paths)
           setPadNames(result.fileNames)
           setOriginalNames(result.originalNames)
           localStorage.setItem("dir", result.dir)
           localStorage.setItem("paths", JSON.stringify(result.paths))
           localStorage.setItem("names", JSON.stringify(result.fileNames))
        })
        
        // Listener for PLAY_SOUND_FROM_WEB
        const removePlaySoundListener = myIpcRenderer.on('PLAY_SOUND_FROM_WEB', (soundName: string) => {
            console.log("Received request to play sound from web:", soundName);
            const functions = soundPlaybackMapRef.current.get(soundName);
            if (functions) {
                functions.play();
            } else {
                console.warn(`Sound not found in playback map: ${soundName}`);
            }
        });

        const removeStopAllListener = myIpcRenderer.on('STOP_ALL_SOUNDS', () => {
            stopAll();
        });

        const removeStopAllWebListener = myIpcRenderer.on('STOP_ALL_SOUNDS_FROM_WEB', () => {
            stopAll();
        });

        return () => {
            // Cleanup listeners
            if (removeListedFilesListener) {
                removeListedFilesListener();
            }
            if (removePlaySoundListener) {
                removePlaySoundListener();
            }
            if (removeStopAllWebListener) {
                removeStopAllWebListener();
            }
            if (removeStopAllListener) {
                removeStopAllListener();
            }
            if (removeSoundboardStateListener) {
                removeSoundboardStateListener();
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    
    const stopAll = () => {
        console.log("Stopping all sounds...");
        soundPlaybackMapRef.current.forEach((fns) => {
            try { fns.stop(); } catch(e) {}
        });
    }

    const handlePathSelection = () => {
        const myIpcRenderer = getIpc();
        if (myIpcRenderer) myIpcRenderer.invoke('APP_showDialog')
    }

    const handleRefreshLibrary = () => {
        const myIpcRenderer = getIpc();
        if (!myIpcRenderer) return;
        let dir = localStorage.getItem('dir')
        if (dir) myIpcRenderer.send('APP_listFiles', dir)
    }

    // Slider style logic moved to inline styles in render

    const handleVirtualVolumeChange = (e:React.FormEvent<HTMLInputElement>) => {
        let val = parseFloat(e.currentTarget.value)/50  // Scale Input to 0.0 - 1.0
        setVirtualVolume(val)
        localStorage.setItem("virtualVolume", val.toString())
    }
    
    const handleVolumeChange = (e:React.FormEvent<HTMLInputElement>) => {
        let val = parseFloat(e.currentTarget.value)/50  // Scale Input to 0.0 - 1.0
        setVolume(val)
        localStorage.setItem("volume", val.toString())
    }
    

    return(
    <div id="controller">   

            <div id="pads-container">
                <div className="pads-header">
                    <div className="search-bar-wrapper" style={{ margin: 0, flex: 1, maxWidth: '400px' }}>
                        <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                        <input
                            type="text"
                            placeholder="Search your library..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="glass-search"
                        />
                        {searchTerm && <button className="clear-search" onClick={() => setSearchTerm('')}>×</button>}
                    </div>
                    <div className="keybind-instruction">
                        Right-click pad to set hotkey • ESC to clear
                    </div>
                </div>
                <div id="pads">
                    <InstantPad
                        outputs={ [selectedPrimaryOutput, selectedSecondaryOutput] }
                        volume={volume}
                        virtualVolume={virtualVolume}
                        audioContext={getAudioContext()}
                        registerPlayFunctions={(name: string, playFn: () => void, stopFn: () => void) => {
                            soundPlaybackMapRef.current.set(name, { play: playFn, stop: stopFn });
                        }}
                    />
                    {paths && paths.map((path, index) => {
                        const name = padNames && padNames[index];
                        if (searchTerm && name && !name.toLowerCase().includes(searchTerm.toLowerCase())) {
                            return null;
                        }
                        return (
                            <Pad    key={path}
                                    outputs={ [selectedPrimaryOutput, selectedSecondaryOutput] } 
                                    source={path} 
                                    name={name}
                                    originalName={originalNames && originalNames[index]}
                                    volume={volume}
                                    virtualVolume={virtualVolume}
                                    audioContext={getAudioContext()}
                                    registerPlayFunctions={(name: string, playFn: () => void, stopFn: () => void) => {
                                        soundPlaybackMapRef.current.set(name, { play: playFn, stop: stopFn });
                                    }}
                            />
                        );
                    })}
                </div>
            </div>


            <div id="settings-bottom-bar">
                <div className="bottom-bar-group" style={{ flex: '0 0 auto', display: 'flex', gap: '8px' }}>
                    <button className="primary-action-btn" onClick={handlePathSelection}>
                        Select Folder
                    </button>
                    <button className="secondary-action-btn" onClick={handleRefreshLibrary} title="Refresh Library" style={{ width: '50px' }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{width: '20px', height: '20px'}}><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
                    </button>
                </div>

                <div className="bottom-bar-group flex-col" style={{ flex: '2 1 200px' }}>
                    <div className="output-mini-group">
                        <label htmlFor="primary-output" title="Primary Output (Headphones)">1. Headphones</label>
                        <select id="primary-output" onChange={ handlePrimaryOutputChange } ref={primaryRef}>
                            {outputs && outputs.map((output, index) => <option key={index} value={ output.deviceId }>{ output.label || `Device ${index + 1}` }</option>)}
                        </select>
                    </div>
                    <div className="output-mini-group">
                        <label htmlFor="secondary-output" title="Secondary Output (Virtual Cable)">2. Mic Inject</label>
                        <select id="secondary-output" onChange={ handleSecondaryOutputChange} ref={secondaryRef}>
                            {outputs && outputs.map((output, index) => <option key={index} value={ output.deviceId }>{ output.label || `Device ${index + 1}` }</option>)}
                        </select>
                    </div>
                </div>

                <div className="bottom-bar-group flex-col" style={{ flex: '1 1 150px' }}>
                    <div className="volume-mini">
                        <label>Vol: <span className="vol-value-mini">{Math.round(volume * 100)}%</span></label>
                        <input className="slider" type="range" min="0" max="50" value={volume * 50} onChange={handleVolumeChange} ref={volumeRef} style={{background: `linear-gradient(to right, #10b981 0%, #10b981 ${volume * 100}%, #0a0f0d ${volume * 100}%, #0a0f0d 100%)`}}></input>
                    </div>
                    <div className="volume-mini">
                        <label>Virt: <span className="vol-value-mini">{Math.round(virtualVolume * 100)}%</span></label>
                        <input className="slider" type="range" min="0" max="50" value={virtualVolume * 50} onChange={handleVirtualVolumeChange} ref={virtualVolumeRef} style={{background: `linear-gradient(to right, #10b981 0%, #10b981 ${virtualVolume * 100}%, #0a0f0d ${virtualVolume * 100}%, #0a0f0d 100%)`}}></input>
                    </div>
                </div>

                <div className="bottom-bar-group" style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center' }}>
                    <Recorder></Recorder>
                </div>

                <div className="bottom-bar-group" style={{ flex: '0 0 auto', display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <ToggleSoundboard></ToggleSoundboard>
                    <button className="btn-important stop-all-btn" onClick={stopAll}>
                        STOP ALL
                    </button>
                </div>
            </div>

    </div>
    )
}

export default Controller
